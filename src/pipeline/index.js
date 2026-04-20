/**
 * Generator-Critic pipeline.
 *
 * For each artifact type:
 *   1. Generator drafts the artifact from the knowledge base.
 *   2. Critic reviews the draft for grounding, schema, completeness.
 *   3. If the Critic is not satisfied, Reviser produces a fixed draft.
 *   4. Repeat up to `maxRevisions` times or until the Critic approves.
 *
 * The pipeline is the heart of the "two AIs talking" idea: the Generator
 * produces, the Critic checks. Both are Claude via the claude-code subprocess.
 *
 * Every step returns the same shape:
 *   { artifact, criticReports[], llmCalls, durationMs }
 */

const fs = require("node:fs");
const crypto = require("node:crypto");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const { callSmartLLM: callLLMWithRetry } = require("../llm/smart-llm");
const { extractJson } = require("../llm/extract-json");
const { buildGeneratorPrompt, buildCriticPrompt, buildReviserPrompt } = require("../llm/prompts");
const { loadSchema, validateArtifact } = require("../schemas");
const { renderArtifact } = require("../render");
const { ARTIFACT_TYPES } = require("../artifact-types");
const { parseDocument } = require("./document-parser");

const SCHEMA_VERSION = "studio-agent-2.0";

async function readSource(sourcePath) {
  const raw = await parseDocument(sourcePath);
  let normalized = raw.replace(/\r\n/g, "\n").trim();
  
  // Güvenlik limiti: Dosya çok büyükse LLM prompt sınırlarını aşmamak için kırp
  const MAX_CHARS = 150000; 
  if (normalized.length > MAX_CHARS) {
    console.log(`Uyarı: Dosya çok büyük (${normalized.length} karakter). İlk ${MAX_CHARS} karakter alınarak kırpıldı.`);
    normalized = normalized.substring(0, MAX_CHARS) + "\n\n...[TRUNCATED DUE TO LENGTH LIMITS]...";
  }

  return {
    path: sourcePath,
    content: raw,
    normalized,
    hash: crypto.createHash("sha256").update(raw).digest("hex"),
  };
}

function wrapArtifact({ artifactType, content, source, stats }) {
  return {
    artifactType,
    schemaVersion: SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    provenance: {
      sourcePath: path.relative(process.cwd(), source.path),
      sourceHash: source.hash,
      model: "claude-code (local subprocess)",
      llmCalls: stats.llmCalls,
      pipeline: "generator-critic",
    },
    content,
  };
}

async function generateOnce({ artifactType, schema, source, log }) {
  const prompt = buildGeneratorPrompt({
    artifactType,
    schema: schema.schema,
    knowledgeBase: source.normalized,
  });
  log(`    → Generator: sending prompt (${prompt.length} chars)`);
  const response = await callLLMWithRetry(prompt);
  log(`    ← Generator: ${response.meta.durationMs}ms, ${response.meta.responseChars} chars`);
  const draft = extractJson(response.text);
  return { draft, meta: response.meta };
}

async function criticizeOnce({ artifactType, schema, source, draft, log }) {
  const prompt = buildCriticPrompt({
    artifactType,
    schema: schema.schema,
    knowledgeBase: source.normalized,
    draftJson: draft,
  });
  log(`    → Critic: reviewing draft`);
  const response = await callLLMWithRetry(prompt);
  log(`    ← Critic: ${response.meta.durationMs}ms`);
  const report = extractJson(response.text);
  return { report, meta: response.meta };
}

async function reviseOnce({ artifactType, schema, source, draft, criticReport, log }) {
  const prompt = buildReviserPrompt({
    artifactType,
    schema: schema.schema,
    knowledgeBase: source.normalized,
    draftJson: draft,
    criticReport,
  });
  log(`    → Reviser: applying ${(criticReport.issues || []).length} fixes`);
  const response = await callLLMWithRetry(prompt);
  log(`    ← Reviser: ${response.meta.durationMs}ms`);
  const revised = extractJson(response.text);
  return { revised, meta: response.meta };
}

async function compileOne({ artifactType, source, outDir, useCritic, maxRevisions, log }) {
  const schema = loadSchema(artifactType);
  const t0 = performance.now();
  let llmCalls = 0;
  const criticReports = [];

  // Step 1: Generator
  log(`  [${artifactType}] Generator drafting...`);
  const { draft: initialDraft } = await generateOnce({ artifactType, schema, source, log });
  llmCalls++;
  let currentDraft = initialDraft;

  // Step 2: Critic + Reviser loop
  if (useCritic) {
    for (let revision = 0; revision < maxRevisions; revision++) {
      log(`  [${artifactType}] Critic reviewing (pass ${revision + 1})...`);
      const { report } = await criticizeOnce({
        artifactType,
        schema,
        source,
        draft: currentDraft,
        log,
      });
      llmCalls++;
      criticReports.push(report);

      if (report.approved === true || report.severity === "ok" || (report.issues || []).length === 0) {
        log(`  [${artifactType}] ✔ Critic approved`);
        break;
      }

      if (report.severity === "minor" && revision > 0) {
        log(`  [${artifactType}] Critic reports minor issues, accepting`);
        break;
      }

      log(`  [${artifactType}] Reviser revising (${(report.issues || []).length} issues)...`);
      const { revised } = await reviseOnce({
        artifactType,
        schema,
        source,
        draft: currentDraft,
        criticReport: report,
        log,
      });
      llmCalls++;
      currentDraft = revised;
    }
  }

  const stats = { llmCalls, durationMs: Math.round(performance.now() - t0) };
  const artifact = wrapArtifact({
    artifactType,
    content: currentDraft.content || currentDraft,
    source,
    stats,
  });

  // Step 3: Schema validation (local; does not count as an LLM call)
  const validation = validateArtifact(artifactType, artifact);
  if (!validation.valid) {
    log(`  [${artifactType}] ⚠ Schema validation warnings:`);
    for (const err of validation.errors.slice(0, 5)) log(`      ${err.path}: ${err.message}`);
  }

  // Step 4: Render and write outputs
  const outputs = await renderArtifact(artifact, outDir);
  log(`  [${artifactType}] Wrote ${outputs.length} file(s): ${outputs.map((output) => path.basename(output)).join(", ")}`);

  return {
    type: artifactType,
    outPath: outputs.map((output) => path.relative(process.cwd(), output)).join(", "),
    artifact,
    validation,
    criticReports,
    stats,
  };
}

async function compile({ sourcePath, outDir, artifactTypes, useCritic = true, maxRevisions = 2, logger }) {
  const log = logger || ((line) => console.log(line));
  const source = await readSource(sourcePath);
  log(`Source: ${path.relative(process.cwd(), sourcePath)}`);
  log(`  SHA-256: ${source.hash.slice(0, 12)}...`);
  log(`  Length:  ${source.normalized.length} chars`);
  log("");

  const t0 = performance.now();
  const results = [];
  const failures = [];
  let totalCalls = 0;

  for (const artifactType of artifactTypes) {
    try {
      const result = await compileOne({
        artifactType,
        source,
        outDir,
        useCritic,
        maxRevisions,
        log,
      });
      results.push(result);
      totalCalls += result.stats.llmCalls;
    } catch (error) {
      log(`  [${artifactType}] ✘ Failed: ${error.message}`);
      if (process.env.DEBUG) log(error.stack);
      failures.push({
        type: artifactType,
        error: error.message,
      });
    }
  }

  return {
    artifacts: results,
    failures,
    stats: {
      llmCalls: totalCalls,
      durationMs: Math.round(performance.now() - t0),
    },
  };
}

module.exports = { compile };
