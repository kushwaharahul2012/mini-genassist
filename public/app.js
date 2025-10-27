const el = (id) => document.getElementById(id);
const textInput = el("textInput");
const analyzeBtn = el("analyzeBtn");
const clearBtn = el("clearBtn");
const status = el("status");
const results = el("results");
const summaryEl = el("summary");
const errorsEl = el("errors");
const metaEl = el("meta");
const keywordsEl = el("keywords");

function showStatus(s) {
  status.textContent = s;
}
function setLoading(on) {
  analyzeBtn.disabled = on;
  analyzeBtn.textContent = on ? "Analyzing…" : "Analyze";
  showStatus(on ? "Working..." : "Ready");
}

function renderResult(json) {
  results.classList.remove("hidden");
  summaryEl.textContent = json.summary || json.ai || "—";
  metaEl.textContent = JSON.stringify(json.meta || {}, null, 2);
  errorsEl.innerHTML =
    (json.errors || []).map((e) => `<li>${escapeHtml(e)}</li>`).join("") ||
    "<li>—</li>";
  keywordsEl.innerHTML =
    (json.keywords || [])
      .slice(0, 10)
      .map((k) => `<li>${escapeHtml(k)}</li>`)
      .join("") || "<li>—</li>";
}

function escapeHtml(s) {
  return String(s).replace(
    /[&<>\"'`]/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
        "`": "&#96;",
      }[c])
  );
}

analyzeBtn.addEventListener("click", async () => {
  const text = textInput.value.trim();
  if (!text) {
    showStatus("Type or paste some text");
    return;
  }
  setLoading(true);
  try {
    const resp = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!resp.ok) {
      const e = await resp.json().catch(() => ({ error: resp.statusText }));
      showStatus("Error: " + (e.error || resp.statusText));
      setLoading(false);
      return;
    }
    const json = await resp.json();
    renderResult(json);
    showStatus("Done");
  } catch (err) {
    console.error(err);
    showStatus("Network error — is the server running?");
  } finally {
    setLoading(false);
  }
});

clearBtn.addEventListener("click", () => {
  textInput.value = "";
  results.classList.add("hidden");
  showStatus("Ready");
});

textInput.placeholder = `Paste logs or text here (example):\n[2025-10-27 10:12:45] ERROR Something failed: TypeError at /app index.js:45`;
