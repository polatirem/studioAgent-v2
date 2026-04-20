const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => reject(error));
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      reject(new Error(stderr.trim() || stdout.trim() || `${command} exited with code ${code}`));
    });
  });
}

function ensureFile(filePath, label = "output") {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} was not created: ${filePath}`);
  }

  const stats = fs.statSync(filePath);
  if (stats.size <= 0) {
    throw new Error(`${label} is empty: ${filePath}`);
  }

  return filePath;
}

function estimateSpeechDuration(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2.5, Math.min(45, words / 2.35 + 0.75));
}

function splitText(text, maxChars = 3200) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxChars) return normalized ? [normalized] : [];

  const sentences = normalized.match(/[^.!?]+[.!?]?/g) || [normalized];
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    const next = current ? `${current} ${sentence.trim()}` : sentence.trim();
    if (next.length > maxChars && current) {
      chunks.push(current);
      current = sentence.trim();
    } else {
      current = next;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function ffmpegConcatPath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/'/g, "'\\''");
}

function ffmpegFilterPath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/:/, "\\:").replace(/'/g, "\\'");
}

function resolveFontFile() {
  const candidates = [
    "C:\\Windows\\Fonts\\arial.ttf",
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "/Library/Fonts/Arial Unicode.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

async function createSilentAudio(outPath, durationSeconds) {
  const duration = Math.max(1, Number(durationSeconds) || 3);
  await runCommand("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "anullsrc=channel_layout=stereo:sample_rate=44100",
    "-t",
    String(duration),
    "-q:a",
    "9",
    "-acodec",
    "libmp3lame",
    outPath,
  ]);
  return ensureFile(outPath, "fallback audio");
}

async function synthesizeSpeech(text, outPath, options = {}) {
  const chunks = splitText(text);
  const duration = options.durationSeconds || estimateSpeechDuration(text);

  if (chunks.length === 0) {
    await createSilentAudio(outPath, duration);
    return { filePath: outPath, fallback: true, error: "No narration text was provided." };
  }

  try {
    const chunkFiles = [];

    for (let index = 0; index < chunks.length; index++) {
      const textFile = path.join(os.tmpdir(), `studio-agent-tts-${process.pid}-${Date.now()}-${index}.txt`);
      const chunkFile = chunks.length === 1
        ? outPath
        : path.join(path.dirname(outPath), `${path.basename(outPath, path.extname(outPath))}-part-${index}.mp3`);

      fs.writeFileSync(textFile, chunks[index], "utf8");

      const args = ["--file", textFile, "--write-media", chunkFile];
      if (options.voice) args.push("--voice", options.voice);
      if (options.rate) args.push("--rate", options.rate);
      if (options.volume) args.push("--volume", options.volume);
      if (options.pitch) args.push("--pitch", options.pitch);

      try {
        await runCommand("edge-tts", args);
        ensureFile(chunkFile, "TTS audio");
        chunkFiles.push(chunkFile);
      } finally {
        fs.rmSync(textFile, { force: true });
      }
    }

    if (chunkFiles.length > 1) {
      const listPath = path.join(path.dirname(outPath), `${path.basename(outPath, path.extname(outPath))}-audio-list.txt`);
      fs.writeFileSync(
        listPath,
        chunkFiles.map((file) => `file '${ffmpegConcatPath(file)}'`).join("\n"),
        "utf8"
      );

      await runCommand("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outPath]);
      ensureFile(outPath, "concatenated TTS audio");
    }

    return { filePath: outPath, fallback: false, error: null };
  } catch (error) {
    if (options.allowFallback === false) throw error;
    await createSilentAudio(outPath, duration);
    return { filePath: outPath, fallback: true, error: error.message };
  }
}

module.exports = {
  createSilentAudio,
  ensureFile,
  estimateSpeechDuration,
  ffmpegConcatPath,
  ffmpegFilterPath,
  resolveFontFile,
  runCommand,
  synthesizeSpeech,
};
