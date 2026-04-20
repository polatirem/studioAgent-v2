const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const express = require("express");
const multer = require("multer");
const fs = require("node:fs");
const { ARTIFACT_TYPES } = require("../src/artifact-types");
const { parseDocument } = require("../src/pipeline/document-parser");
const { compile } = require("../src/pipeline");
const { callSmartLLM: callLLM } = require("../src/llm/smart-llm");

const app = express();
const PORT = Number(process.env.PORT || 3000);

const projectRoot = path.resolve(__dirname, "..");
const uploadDir = path.join(projectRoot, "uploads");
const outputDir = path.join(projectRoot, "outputs");

fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(outputDir, { recursive: true });

// In-memory source store (survives between requests, resets on server restart)
const sources = new Map();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || ".md";
    cb(null, `uploaded-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const upload = multer({ storage });

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} | ${res.statusCode} | ${duration}ms`);
  });
  next();
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(__dirname));
app.use("/outputs", express.static(outputDir));

function outputFileInfo(filePath) {
  const absolute = path.resolve(filePath);
  const relative = path.relative(outputDir, absolute);
  if (relative.startsWith("..") || path.isAbsolute(relative) || !fs.existsSync(absolute)) return null;
  const stats = fs.statSync(absolute);
  const normalized = relative.replace(/\\/g, "/");
  return {
    name: path.basename(absolute),
    path: normalized,
    url: `/outputs/${normalized}`,
    ext: path.extname(absolute).toLowerCase(),
    size: stats.size,
  };
}

async function combineSourceContent(sourceIds) {
  const parts = [];
  for (const id of sourceIds) {
    const source = sources.get(id);
    if (!source) continue;
    try {
      const text = await parseDocument(source.path);
      parts.push(`=== KAYNAK: ${source.name} ===\n${text}`);
    } catch (err) {
      console.error(`Failed to parse source ${source.name}: ${err.message}`);
    }
  }
  return parts.join("\n\n");
}

// ─── Main page ───────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/artifact-types", (req, res) => {
  res.json({ ok: true, artifactTypes: ARTIFACT_TYPES });
});

// ─── Sources API ─────────────────────────────────────────────────────────────
app.post("/api/sources", upload.array("files", 20), (req, res) => {
  const uploaded = [];
  for (const file of req.files || []) {
    const id = crypto.randomUUID();
    const ext = path.extname(file.originalname).toLowerCase();
    sources.set(id, {
      id,
      name: file.originalname,
      path: file.path,
      size: file.size,
      ext,
    });
    uploaded.push({ id, name: file.originalname, size: file.size, ext });
  }
  res.json({ ok: true, uploaded });
});

app.delete("/api/sources/:id", (req, res) => {
  const source = sources.get(req.params.id);
  if (!source) return res.status(404).json({ ok: false, error: "Source not found" });
  fs.unlink(source.path, () => {});
  sources.delete(req.params.id);
  res.json({ ok: true });
});

// ─── Chat API ────────────────────────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  const { sourceIds = [], message } = req.body;
  if (!message?.trim()) return res.status(400).json({ ok: false, error: "No message provided" });

  try {
    let prompt;
    if (sourceIds.length > 0) {
      const sourceContent = await combineSourceContent(sourceIds);
      prompt = `Sen yardımcı bir akademik asistansın. Aşağıdaki kaynak belgelerine dayanarak kullanıcının sorusunu yanıtla. Yalnızca kaynaklardaki bilgileri kullan; spekülasyon yapma. Yanıtını kaynakların dilinde ver.\n\nKAYNAKLAR:\n${sourceContent.slice(0, 80000)}\n\nKULLANICI SORUSU: ${message}\n\nYANIT:`;
    } else {
      prompt = message;
    }

    const result = await callLLM(prompt, { timeoutMs: 120_000 });
    res.json({ ok: true, response: result.text });
  } catch (err) {
    console.error("[chat error]", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── Generate API ─────────────────────────────────────────────────────────────
app.post("/api/generate", async (req, res) => {
  const { sourceIds = [], artifactType } = req.body;

  if (!artifactType) return res.status(400).json({ ok: false, error: "No artifactType specified" });

  const knownTypes = ARTIFACT_TYPES.map((t) => t.type);
  if (!knownTypes.includes(artifactType)) {
    return res.status(400).json({ ok: false, error: `Unknown artifact type: ${artifactType}` });
  }

  if (sourceIds.length === 0) {
    return res.status(400).json({ ok: false, error: "No sources selected" });
  }

  const combinedContent = await combineSourceContent(sourceIds);
  if (!combinedContent) {
    return res.status(400).json({ ok: false, error: "Could not read selected sources" });
  }

  const tempPath = path.join(uploadDir, `combined-${Date.now()}.md`);
  fs.writeFileSync(tempPath, combinedContent, "utf8");

  const trace = [];
  try {
    const result = await compile({
      sourcePath: tempPath,
      outDir: outputDir,
      artifactTypes: [artifactType],
      useCritic: true,
      maxRevisions: 2,
      logger: (line) => {
        console.log(`  -> ${line}`);
        trace.push(line);
      },
    });

    const produced = (result.artifacts || []).map((item) => ({
      type: item.type,
      valid: item.validation?.valid ?? null,
      validationErrors: item.validation?.errors || [],
      llmCalls: item.stats?.llmCalls ?? 0,
      durationMs: item.stats?.durationMs ?? 0,
      files: String(item.outPath || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => outputFileInfo(path.resolve(projectRoot, p)))
        .filter(Boolean),
      renderWarnings: item.artifact?.renderWarnings || [],
    }));

    const ok = produced.length > 0 && (result.failures || []).length === 0;
    return res.json({ ok, produced, failures: result.failures || [], trace, stats: result.stats });
  } catch (err) {
    console.error("[generate error]", err);
    return res.status(500).json({ ok: false, error: err.message, trace });
  } finally {
    fs.unlink(tempPath, () => {});
  }
});

// ─── Delete generated output files ───────────────────────────────────────────
app.delete("/api/outputs", (req, res) => {
  const { paths = [] } = req.body;
  let deleted = 0;
  for (const p of paths) {
    const absolute = path.resolve(outputDir, p);
    const relative = path.relative(outputDir, absolute);
    if (relative.startsWith("..") || path.isAbsolute(relative)) continue; // block traversal
    if (fs.existsSync(absolute)) { fs.unlinkSync(absolute); deleted++; }
  }
  res.json({ ok: true, deleted });
});

// ─── Legacy single-upload endpoint (backward compat) ────────────────────────
app.post("/upload", upload.single("knowledgeBase"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "No knowledge base file was uploaded." });
    }

    const artifactType = req.body.artifactType || "executive-summary";
    const knownTypes = ARTIFACT_TYPES.map((item) => item.type);

    if (!knownTypes.includes(artifactType)) {
      return res.status(400).json({ ok: false, error: `Unknown artifact type: ${artifactType}` });
    }

    const trace = [];
    const compileResult = await compile({
      sourcePath: req.file.path,
      outDir: outputDir,
      artifactTypes: [artifactType],
      useCritic: true,
      maxRevisions: 2,
      logger: (line) => {
        console.log(`  -> ${line}`);
        trace.push(line);
      },
    });

    const produced = (compileResult.artifacts || []).map((item) => ({
      type: item.type,
      outPath: item.outPath,
      valid: item.validation?.valid ?? null,
      validationErrors: item.validation?.errors || [],
      llmCalls: item.stats?.llmCalls ?? 0,
      durationMs: item.stats?.durationMs ?? 0,
      files: String(item.outPath || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => outputFileInfo(path.resolve(projectRoot, p)))
        .filter(Boolean),
      renderWarnings: item.artifact?.renderWarnings || [],
    }));

    const ok = produced.length > 0 && (compileResult.failures || []).length === 0;

    return res.json({
      ok,
      message: ok ? "Artifact generated." : "Artifact generation failed.",
      uploadedFile: path.basename(req.file.path),
      artifactType,
      produced,
      failures: compileResult.failures || [],
      trace,
      stats: compileResult.stats,
    });
  } catch (error) {
    console.error(`[!] Server error: ${error.message}`);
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
