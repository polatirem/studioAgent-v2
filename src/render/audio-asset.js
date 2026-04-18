const path = require("node:path");
const { exec } = require("node:child_process");

/**
 * audio-asset renderer
 *
 * Input:
 *  - artifact.content.narration (string)
 *
 * Output:
 *  - audio-asset.mp3 (real audio file)
 */

function runTTS(text, outPath) {
  return new Promise((resolve, reject) => {
    const safeText = text.replace(/"/g, '\\"');
    const command = `edge-tts --text "${safeText}" --write-media "${outPath}"`;

    exec(command, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || error.message));
      }
      resolve(outPath);
    });
  });
}

async function renderAudioAsset(artifact, outDir) {
  const content = artifact.content || {};
  const narration = content.narration;

  if (!narration || typeof narration !== "string") {
    throw new Error("audio-asset: content.narration field is missing");
  }

  const filePath = path.join(outDir, "audio-asset.mp3");
  await runTTS(narration, filePath);

  return filePath;
}

module.exports = { renderAudioAsset };