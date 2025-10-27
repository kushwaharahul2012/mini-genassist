terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~>3.0"
    }
  }
  required_version = ">= 1.1.0"
}

provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "rg" {
  name     = "${var.prefix}-rg"
  location = var.location
  tags = { project = var.prefix }
}

resource "azurerm_container_registry" "acr" {
  name                = lower(replace("${var.prefix}acr", "[^a-z0-9]", ""))
  resource_group_name = azurerm_resource_group.rg.name
  location            = azurerm_resource_group.rg.location
  sku                 = var.acr_sku
  admin_enabled       = false
}

resource "azurerm_log_analytics_workspace" "law" {
  name                = "${var.prefix}-law"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  sku                 = "PerGB2018"
  retention_in_days   = 7
}

resource "azurerm_container_app_environment" "env" {
  name                = "${var.prefix}-env"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.law.id
}

resource "azurerm_application_insights" "appi" {
  name                = "${var.prefix}-appi"
  location            = azurerm_resource_group.rg.location
  resource_group_name = azurerm_resource_group.rg.name
  application_type    = "web"
  retention_in_days   = 7
}

resource "azurerm_container_app" "app" {
  name                         = var.container_app_name
  location                     = azurerm_resource_group.rg.location
  resource_group_name          = azurerm_resource_group.rg.name
  container_app_environment_id = azurerm_container_app_environment.env.id

  configuration {
    ingress {
      external_enabled = true
      target_port      = 3000
      transport        = "Auto"
      traffic {
        latest_revision = true
        weight = 100
      }
    }

    registries {
      server   = azurerm_container_registry.acr.login_server
      # CI will handle auth/pushing
    }

    active_revisions_mode = "Single"
  }

  template {
    container {
      name   = "mini-genassist"
      image  = "${azurerm_container_registry.acr.login_server}/mini-genassist:latest"
      cpu    = 0.25
      memory = "0.5Gi"
      probes {
        type = "Readiness"
        http_get {
          path = "/api/health"
          port = 3000
        }
      }
    }

    scale {
      min_replicas = 0
      max_replicas = 2
      rules {}
    }
  }

  tags = { environment = "dev" }
}
