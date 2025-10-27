// server.js — Express server + static UI + optional OpenAI/Azure OpenAI integration
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const path = require("path");
const fetch = require("node-fetch"); // lightweight fetch for optional remote calls

const app = express();
app.use(cors());
app.use(bodyParser.json());

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

// health
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", message: "Mini GenAssist API running locally" })
);

// analysis endpoint — stub by default; can call OpenAI/Azure OpenAI if env configured
app.post("/api/analyze", async (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Missing "text" in body' });

  // If AZURE_OPENAI_ENDPOINT + AZURE_OPENAI_KEY set, call Azure OpenAI (deployment name in AZURE_OPENAI_DEPLOYMENT)
  const azureEndpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const azureKey = process.env.AZURE_OPENAI_KEY;
  const azureDeployment = process.env.AZURE_OPENAI_DEPLOYMENT || "gpt-4o-mini";

  if (azureEndpoint && azureKey) {
    try {
      const response = await fetch(
        `${azureEndpoint}/openai/deployments/${azureDeployment}/chat/completions?api-version=2024-12-01`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": azureKey,
          },
          body: JSON.stringify({
            messages: [
              {
                role: "user",
                content: `Summarize and list errors from the following text:\n\n${text}`,
              },
            ],
            max_tokens: 350,
          }),
        }
      );
      const json = await response.json();
      const content =
        json?.choices?.[0]?.message?.content || JSON.stringify(json);
      return res.json({ ai: content });
    } catch (err) {
      console.error("Azure OpenAI call failed", err);
      // fallthrough to local stub
    }
  }

  // Local stubbed analysis (fast, zero-cost)
  const summary = text.slice(0, 250) + (text.length > 250 ? "…" : "");
  const errors = (
    text.match(/error|fail|exception|traceback|panic/gi) || []
  ).slice(0, 20);
  const keywords = (text.match(/\b[A-Za-z]{3,}\b/g) || [])
    .slice(0, 20)
    .filter((v, i, a) => a.indexOf(v) === i);

  return res.json({
    summary,
    meta: { length: text.length, foundErrors: errors.length },
    errors,
    keywords,
  });
});

// SPA fallback — robust middleware-based
app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(publicDir, "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`✅ Server + UI running at http://localhost:${PORT}`)
);
