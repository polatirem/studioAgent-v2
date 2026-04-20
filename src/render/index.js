/**
 * Render dispatcher.
 *
 * Every artifact type knows how to serialize itself to one or more files.
 * All artifacts emit a .json file (machine-readable); some additionally
 * emit a human-facing format (.pptx, .html, .svg, .md).
 *
 * renderArtifact(artifact, outDir) -> Promise<string[]>  // array of output paths
 */

const fs = require("node:fs");
const path = require("node:path");
const { renderAudioAsset } = require("./audio-asset");
const { renderSlideDeck } = require("./slide-deck");
const { renderQuizHtml } = require("./quiz-html");
const { renderFaqHtml } = require("./faq-html");
const { renderExecutiveSummaryMd } = require("./executive-summary-md");
const { renderWorksheetMd } = require("./worksheet-md");
const { renderAudioScriptMd } = require("./audio-script-md");
const { renderInfographicSvg } = require("./infographic-svg");
const { renderJamaGraphicalAbstractSvg } = require("./jama-graphical-abstract-svg");
const { renderVideoAsset } = require("./video-asset");
const { ensureFile } = require("./media-utils");

function writeJson(artifact, outDir) {
  const file = path.join(outDir, `${artifact.artifactType}.json`);
  fs.writeFileSync(file, JSON.stringify(artifact, null, 2), "utf8");
  return file;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function writeMarkdown(filePath, content) {
  fs.writeFileSync(filePath, content, "utf8");
  return filePath;
}

function renderSourceReferencesMd(sourceReferences) {
  const refs = safeArray(sourceReferences);
  if (refs.length === 0) return "";

  let md = `\n## Source References\n`;

  refs.forEach((ref) => {
    if (typeof ref === "string") {
      md += `- ${ref}\n`;
    } else if (ref && typeof ref === "object") {
      const label = ref.label || ref.text || ref.sourceReference || ref.title || "Unknown";
      const section = ref.section ? ` (${ref.section})` : "";
      md += `- ${label}${section}\n`;
    }
  });

  return md;
}

function renderVideoPackageMd(artifact, outDir) {
  const content = artifact.content || {};
  const scenes = safeArray(content.scenes);

  let md = `# ${content.title || "Video Package"}\n\n`;

  if (content.audience) {
    md += `**Audience:** ${content.audience}\n\n`;
  }

  if (content.status) {
    md += `**Status:** ${content.status}\n\n`;
  }

  if (content.coreMessage) {
    md += `## Core Message\n${content.coreMessage}\n\n`;
  }

  if (content.targetDuration) {
    md += `## Target Duration\n${content.targetDuration}\n\n`;
  }

  if (content.narrationStyle) {
    md += `## Narration Style\n${content.narrationStyle}\n\n`;
  }

  md += `## Scenes\n`;

  if (scenes.length === 0) {
    md += `No scenes available.\n`;
  } else {
    scenes.forEach((scene, index) => {
      md += `\n### Scene ${index + 1}: ${scene.title || "Untitled Scene"}\n`;
      if (scene.goal) md += `- **Goal:** ${scene.goal}\n`;
      if (scene.visuals) md += `- **Visuals:** ${scene.visuals}\n`;
      if (scene.narration) md += `- **Narration:** ${scene.narration}\n`;
      if (scene.sourceReference) md += `- **Source:** ${scene.sourceReference}\n`;
    });
  }

  md += renderSourceReferencesMd(content.sourceReferences);

  const filePath = path.join(outDir, "video-package.md");
  return writeMarkdown(filePath, md);
}

function renderTeachingOutlineMd(artifact, outDir) {
  const content = artifact.content || {};
  const sections = safeArray(content.sections);

  let md = `# ${content.title || "Teaching Outline"}\n\n`;

  if (content.audience) {
    md += `**Audience:** ${content.audience}\n\n`;
  }

  if (content.status) {
    md += `**Status:** ${content.status}\n\n`;
  }

  if (content.learningObjective) {
    md += `## Learning Objective\n${content.learningObjective}\n\n`;
  }

  md += `## Teaching Sections\n`;

  if (sections.length === 0) {
    md += `No teaching sections available.\n`;
  } else {
    sections.forEach((section, index) => {
      md += `\n### ${index + 1}. ${section.title || "Untitled Section"}\n`;
      if (section.purpose) md += `- **Purpose:** ${section.purpose}\n`;

      if (Array.isArray(section.explanationPoints) && section.explanationPoints.length > 0) {
        md += `- **Explanation Points:**\n`;
        section.explanationPoints.forEach((point) => {
          md += `  - ${point}\n`;
        });
      }

      if (section.sourceReference) {
        md += `- **Source:** ${section.sourceReference}\n`;
      }
    });
  }

  md += renderSourceReferencesMd(content.sourceReferences);

  const filePath = path.join(outDir, "teaching-outline.md");
  return writeMarkdown(filePath, md);
}

function renderSummaryNotesMd(artifact, outDir) {
  const content = artifact.content || {};
  const keyPoints = safeArray(content.keyPoints);

  let md = `# ${content.title || "Summary Notes"}\n\n`;

  if (content.audience) {
    md += `**Audience:** ${content.audience}\n\n`;
  }

  if (content.status) {
    md += `**Status:** ${content.status}\n\n`;
  }

  md += `## Key Points\n`;

  if (keyPoints.length === 0) {
    md += `- No key points available.\n`;
  } else {
    keyPoints.forEach((point) => {
      if (typeof point === "string") {
        md += `- ${point}\n`;
      } else if (point && typeof point === "object") {
        md += `- ${point.text || point.claim || "Untitled point"}`;
        if (point.sourceReference) {
          md += ` _(Source: ${point.sourceReference})_`;
        }
        md += `\n`;
      }
    });
  }

  md += renderSourceReferencesMd(content.sourceReferences);

  const filePath = path.join(outDir, "summary-notes.md");
  return writeMarkdown(filePath, md);
}

function renderDecisionCardMd(artifact, outDir) {
  const content = artifact.content || {};
  const evidence = safeArray(content.evidence);

  let md = `# ${content.title || "Decision Card"}\n\n`;

  if (content.audience) {
    md += `**Audience:** ${content.audience}\n\n`;
  }

  if (content.status) {
    md += `**Status:** ${content.status}\n\n`;
  }

  if (content.decision) {
    md += `## Decision\n${content.decision}\n\n`;
  }

  if (content.whyItMatters) {
    md += `## Why It Matters\n${content.whyItMatters}\n\n`;
  }

  md += `## Evidence\n`;
  if (evidence.length === 0) {
    md += `- No evidence available.\n`;
  } else {
    evidence.forEach((item) => {
      if (typeof item === "string") {
        md += `- ${item}\n`;
      } else if (item && typeof item === "object") {
        md += `- ${item.text || item.claim || "Untitled evidence"}`;
        if (item.sourceReference) {
          md += ` _(Source: ${item.sourceReference})_`;
        }
        md += `\n`;
      }
    });
  }

  if (content.recommendedAction) {
    md += `\n## Recommended Action\n${content.recommendedAction}\n`;
  }

  md += renderSourceReferencesMd(content.sourceReferences);

  const filePath = path.join(outDir, "decision-card.md");
  return writeMarkdown(filePath, md);
}

async function renderArtifact(artifact, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const outputs = [];

  switch (artifact.artifactType) {
    case "slide-deck": {
      outputs.push(await renderSlideDeck(artifact, outDir));
      break;
    }
    case "audio-asset": {
      outputs.push(await renderAudioAsset(artifact, outDir));
      break;
    }
    case "quiz": {
      outputs.push(renderQuizHtml(artifact, outDir));
      break;
    }

    case "faq": {
      outputs.push(renderFaqHtml(artifact, outDir));
      break;
    }

    case "executive-summary": {
      outputs.push(renderExecutiveSummaryMd(artifact, outDir));
      break;
    }

    case "worksheet": {
      outputs.push(renderWorksheetMd(artifact, outDir));
      break;
    }

    case "audio-script": {
      outputs.push(renderAudioScriptMd(artifact, outDir));
      break;
    }

    case "infographic": {
      outputs.push(renderInfographicSvg(artifact, outDir));
      break;
    }

    case "jama-graphical-abstract": {
      // Async renderer returns array: [svg, png, pdf]
      const outFiles = await renderJamaGraphicalAbstractSvg(artifact, outDir);
      for (const f of outFiles) outputs.push(f);
      break;
    }

    case "video-package": {
      outputs.push(renderVideoPackageMd(artifact, outDir));
      break;
    }

    case "video-asset": {
      outputs.push(await renderVideoAsset(artifact, outDir));
      break;
    }

    case "teaching-outline": {
      outputs.push(renderTeachingOutlineMd(artifact, outDir));
      break;
    }

    case "summary-notes": {
      outputs.push(renderSummaryNotesMd(artifact, outDir));
      break;
    }

    case "decision-card": {
      outputs.push(renderDecisionCardMd(artifact, outDir));
      break;
    }

    default:
      // JSON is enough for unknown types.
      break;
  }

  const jsonPath = writeJson(artifact, outDir);
  const allOutputs = [jsonPath, ...outputs];

  for (const output of allOutputs) {
    ensureFile(output, `${artifact.artifactType} render output`);
  }

  return allOutputs;
}

module.exports = { renderArtifact };
