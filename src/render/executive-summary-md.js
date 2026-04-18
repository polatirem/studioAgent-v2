const fs = require("node:fs");
const path = require("node:path");

function renderExecutiveSummaryMd(artifact, outDir) {
  const { content } = artifact;
  const lines = [];

  lines.push(`# ${content.title || "Executive Summary"}`);
  lines.push("");
  lines.push(`*Audience: ${content.audience || "General"} · Generated: ${artifact.generatedAt}*`);
  lines.push("");
  lines.push("## Overview");
  lines.push("");
  lines.push(content.overview || "");
  lines.push("");

  lines.push("## Key Findings");
  lines.push("");
  for (const finding of content.keyFindings || []) {
    const confidence = typeof finding.confidence === "number" ? ` *(confidence: ${finding.confidence.toFixed(2)})*` : "";
    lines.push(`- **${finding.claim}** — Source: ${finding.sourceReference}${confidence}`);
  }
  lines.push("");

  if ((content.statisticalEvidence || []).length > 0) {
    lines.push("## Statistical Evidence");
    lines.push("");
    for (const evidence of content.statisticalEvidence) lines.push(`- ${evidence}`);
    lines.push("");
  }

  lines.push("## Implications");
  lines.push("");
  for (const item of content.implications || []) lines.push(`- ${item}`);
  lines.push("");

  lines.push("## Recommended Actions");
  lines.push("");
  for (const action of content.recommendedActions || []) lines.push(`- ${action}`);
  lines.push("");

  lines.push("---");
  lines.push(`*Source: ${artifact.provenance.sourcePath} · SHA: ${artifact.provenance.sourceHash.slice(0, 12)} · LLM calls: ${artifact.provenance.llmCalls || 0}*`);

  const outPath = path.join(outDir, "executive-summary.md");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  return outPath;
}

module.exports = { renderExecutiveSummaryMd };
