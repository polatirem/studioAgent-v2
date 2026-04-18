const fs = require("node:fs");
const path = require("node:path");

function renderWorksheetMd(artifact, outDir) {
  const { content } = artifact;
  const lines = [];

  lines.push(`# ${content.title || "Worksheet"}`);
  lines.push("");
  if (content.audience) lines.push(`*Audience: ${content.audience}*\n`);

  lines.push("## Learning Goals");
  lines.push("");
  for (const goal of content.learningGoals || []) lines.push(`- ${goal}`);
  lines.push("");

  lines.push("## Exercises");
  lines.push("");
  for (const exercise of content.exercises || []) {
    lines.push(`### ${exercise.id}. ${exercise.prompt}`);
    lines.push("");
    lines.push(`*Skill: ${exercise.skillType} · Source: ${exercise.sourceReference}*`);
    lines.push("");
    lines.push("> Your answer:");
    lines.push("> ");
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push("## Answer Key");
  lines.push("");
  for (const [id, answer] of Object.entries(content.answerKey || {})) {
    lines.push(`**${id}.** ${answer}`);
    lines.push("");
  }

  lines.push("---");
  lines.push(`*Source: ${artifact.provenance.sourcePath} · SHA: ${artifact.provenance.sourceHash.slice(0, 12)}*`);

  const outPath = path.join(outDir, "worksheet.md");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  return outPath;
}

module.exports = { renderWorksheetMd };
