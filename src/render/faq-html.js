const fs = require("node:fs");
const path = require("node:path");

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderFaqHtml(artifact, outDir) {
  const { content } = artifact;
  const items = (content.items || []).map((item) => `
    <details class="faq-item">
      <summary>${escapeHtml(item.question)}</summary>
      <p>${escapeHtml(item.answer)}</p>
      <p class="faq-source">Source: ${escapeHtml(item.sourceReference)}</p>
    </details>
  `).join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(content.title || "FAQ")}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 760px; margin: 2rem auto; padding: 0 1.5rem; color: #1f2937; line-height: 1.6; }
    h1 { font-size: 1.75rem; }
    .meta { color: #6b7280; margin-bottom: 2rem; }
    .faq-item { border-bottom: 1px solid #e5e7eb; padding: 1rem 0; }
    .faq-item summary { font-weight: 600; cursor: pointer; font-size: 1.05rem; }
    .faq-item[open] summary { margin-bottom: 0.5rem; }
    .faq-source { color: #6b7280; font-size: 0.85rem; font-style: italic; margin-top: 0.5rem; }
  </style>
</head>
<body>
  <h1>${escapeHtml(content.title || "FAQ")}</h1>
  <p class="meta">Generated ${artifact.generatedAt} · ${(content.items || []).length} questions</p>
  ${items}
</body>
</html>`;

  const outPath = path.join(outDir, "faq.html");
  fs.writeFileSync(outPath, html, "utf8");
  return outPath;
}

module.exports = { renderFaqHtml };
