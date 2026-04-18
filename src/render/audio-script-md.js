const fs = require("node:fs");
const path = require("node:path");

function formatTimestamp(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function renderAudioScriptMd(artifact, outDir) {
  const { content } = artifact;
  const lines = [];

  lines.push(`# ${content.title || "Audio Overview Script"}`);
  lines.push("");
  lines.push(`*Total duration: ${formatTimestamp(content.totalDurationSeconds || 0)} · Generated: ${artifact.generatedAt}*`);
  lines.push("");

  if ((content.hosts || []).length > 0) {
    lines.push("## Hosts");
    lines.push("");
    for (const host of content.hosts) lines.push(`- **${host.name}** — ${host.role}`);
    lines.push("");
  }

  lines.push("## Script");
  lines.push("");
  for (const segment of content.segments || []) {
    lines.push(`**[${formatTimestamp(segment.startSeconds)}] ${segment.speaker}:** ${segment.line}`);
    if (segment.tone) lines.push(`*(tone: ${segment.tone})*`);
    lines.push(`<sub>Source: ${segment.sourceReference}</sub>`);
    lines.push("");
  }

  lines.push("---");
  lines.push(`*Source: ${artifact.provenance.sourcePath} · SHA: ${artifact.provenance.sourceHash.slice(0, 12)} · This is a script outline; use a TTS engine (e.g. OpenAI TTS, ElevenLabs) to produce the final audio file.*`);

  const outPath = path.join(outDir, "audio-script.md");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  return outPath;
}

module.exports = { renderAudioScriptMd };
