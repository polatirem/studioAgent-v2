const fs = require("node:fs");
const path = require("node:path");

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderQuizHtml(artifact, outDir) {
  const { content } = artifact;
  const questions = (content.questions || []).map((question, index) => `
    <li class="question">
      <div class="q-head">
        <span class="q-num">${index + 1}</span>
        <span class="q-tags">${escapeHtml(question.type)} · ${escapeHtml(question.difficulty)}</span>
      </div>
      <p class="q-text">${escapeHtml(question.question)}</p>
      <details class="q-answer">
        <summary>Show answer</summary>
        <p>${escapeHtml(question.answer)}</p>
        <p class="q-source">Source: ${escapeHtml(question.sourceReference)}</p>
      </details>
    </li>
  `).join("");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(content.title || "Quiz")}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 780px; margin: 2rem auto; padding: 0 1.5rem; color: #1f2937; line-height: 1.55; }
    h1 { font-size: 1.75rem; margin-bottom: 0.25rem; }
    .meta { color: #6b7280; font-size: 0.875rem; margin-bottom: 2rem; }
    ol { list-style: none; padding: 0; }
    .question { border: 1px solid #e5e7eb; border-radius: 10px; padding: 1rem 1.25rem; margin-bottom: 1rem; background: #ffffff; }
    .q-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
    .q-num { background: #2563eb; color: #ffffff; border-radius: 999px; padding: 0.1rem 0.6rem; font-size: 0.875rem; font-weight: 600; }
    .q-tags { color: #6b7280; font-size: 0.8rem; }
    .q-text { font-size: 1.05rem; margin: 0.5rem 0; }
    .q-answer { margin-top: 0.5rem; }
    .q-answer summary { cursor: pointer; color: #2563eb; font-weight: 500; }
    .q-answer[open] summary { margin-bottom: 0.5rem; }
    .q-source { color: #6b7280; font-size: 0.85rem; font-style: italic; }
  </style>
</head>
<body>
  <h1>${escapeHtml(content.title || "Quiz")}</h1>
  <p class="meta">Generated ${artifact.generatedAt} · ${(content.questions || []).length} questions · ${artifact.provenance.llmCalls || 0} LLM calls</p>
  <ol>${questions}</ol>
</body>
</html>`;

  const outPath = path.join(outDir, "quiz.html");
  fs.writeFileSync(outPath, html, "utf8");
  return outPath;
}

module.exports = { renderQuizHtml };
