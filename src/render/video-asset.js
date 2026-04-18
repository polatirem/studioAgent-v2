const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

function escape(text) {
  return text.replace(/"/g, '\\"');
}

function generateAudio(text, outPath) {
  const cmd = `edge-tts --text "${escape(text)}" --write-media "${outPath}"`;
  execSync(cmd);
}

function sanitizeText(text) {
  return text
    .replace(/%/g, "%%")        // 🔥 KRİTİK (senin hatan buradan geliyor)
    .replace(/:/g, "\\:")
    .replace(/'/g, "")
    .replace(/"/g, '\\"')
    .replace(/,/g, "\\,")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\n/g, " ");
}

function createSlideImage(text, outPath) {
  const safeText = sanitizeText(text);

  const cmd = `ffmpeg -y -f lavfi -i color=c=black:s=1280x720 -vf "drawtext=fontfile=C\\\\:/Windows/Fonts/arial.ttf:text='${safeText}':fontcolor=white:fontsize=40:x=(w-text_w)/2:y=(h-text_h)/2" -frames:v 1 "${outPath}"`;

  execSync(cmd);
}

async function renderVideoAsset(artifact, outDir) {
  const content = artifact.content || {};
  const scenes = content.scenes;

  if (!scenes || !Array.isArray(scenes)) {
    throw new Error("video-asset: scenes bulunamadı (video-package gerekli)");
  }

  const tempFiles = [];

  // her sahne için görsel + ses üret
  scenes.forEach((scene, i) => {
    const imgPath = path.join(outDir, `scene-${i}.png`);
    const audioPath = path.join(outDir, `scene-${i}.mp3`);

    createSlideImage(scene.title, imgPath);
    generateAudio(scene.narration, audioPath);

    tempFiles.push({ imgPath, audioPath });
  });

  // concat listesi oluştur
  const listPath = path.join(outDir, "list.txt");
  let listContent = "";

  tempFiles.forEach((f) => {
    listContent += `file '${f.imgPath}'\n`;
    listContent += `duration 3\n`;
  });

  fs.writeFileSync(listPath, listContent);

  const tempVideo = path.join(outDir, "temp-video.mp4");

  // görsellerden video
  execSync(
    `ffmpeg -y -f concat -safe 0 -i "${listPath}" -vsync vfr -pix_fmt yuv420p "${tempVideo}"`
  );

  const finalVideo = path.join(outDir, "video-asset.mp4");

  // sadece ilk audioyu kullan (basit versiyon)
  // her scene için video oluştur (image + audio)
const sceneVideos = [];

tempFiles.forEach((f, i) => {
  const sceneVideo = path.join(outDir, `scene-video-${i}.mp4`);

  execSync(
    `ffmpeg -y -loop 1 -i "${f.imgPath}" -i "${f.audioPath}" -shortest -c:v libx264 -c:a aac -pix_fmt yuv420p "${sceneVideo}"`
  );

  sceneVideos.push(sceneVideo);
});

// concat listesi
const concatList = path.join(outDir, "concat.txt");
let concatContent = "";

sceneVideos.forEach(v => {
  concatContent += `file '${v}'\n`;
});

fs.writeFileSync(concatList, concatContent);

// final video
execSync(
  `ffmpeg -y -f concat -safe 0 -i "${concatList}" -c copy "${finalVideo}"`
);

  return finalVideo;
}

module.exports = { renderVideoAsset };