const express = require("express");
const multer = require("multer");
const path = require("node:path");
const fs = require("node:fs");

const { compile } = require("../src/pipeline");
const { ARTIFACT_TYPES } = require("../src/artifact-types");

const app = express();
const PORT = 3000;

const projectRoot = path.resolve(__dirname, "..");
const uploadDir = path.join(projectRoot, "uploads");
const outputDir = path.join(projectRoot, "outputs");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || ".md";
    cb(null, `uploaded-${Date.now()}${ext}`);
  },
});

const upload = multer({ storage });

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(__dirname));
app.use("/outputs", express.static(outputDir));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/artifact-types", (req, res) => {
  res.json({
    ok: true,
    artifactTypes: ARTIFACT_TYPES,
  });
});

app.post("/upload", upload.single("knowledgeBase"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: "Dosya yüklenmedi.",
      });
    }

    const artifactType = req.body.artifactType || "executive-summary";

    const knownTypes = ARTIFACT_TYPES.map((item) => item.type);
    if (!knownTypes.includes(artifactType)) {
      return res.status(400).json({
        ok: false,
        error: `Geçersiz artifact türü: ${artifactType}`,
      });
    }

    const compileResult = await compile({
      sourcePath: req.file.path,
      outDir: outputDir,
      artifactTypes: [artifactType],
      useCritic: false,
      maxRevisions: 2,
      logger: () => {}, // web tarafında terminal log spam olmasın
    });

    const produced = (compileResult.artifacts || []).map((item) => ({
      type: item.type,
      outPath: item.outPath,
      valid: item.validation?.valid ?? null,
      llmCalls: item.stats?.llmCalls ?? 0,
      durationMs: item.stats?.durationMs ?? 0,
    }));

    return res.json({
      ok: true,
      message: "Artifact üretildi.",
      uploadedFile: path.basename(req.file.path),
      artifactType,
      produced,
      stats: compileResult.stats,
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error.message,
      stack: process.env.DEBUG ? error.stack : undefined,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Studio UI running at: http://localhost:${PORT}`);
});