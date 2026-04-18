/**
 * JSON Schema validator backed by Ajv.
 *
 * Every artifact type ships with a JSON Schema that defines its contract
 * (required fields, types, source-grounding expectations). This module loads
 * those schemas once and exposes a `validate(type, payload)` entry point.
 */

const fs = require("node:fs");
const path = require("node:path");
const Ajv = require("ajv");
const addFormats = require("ajv-formats");

const SCHEMA_DIR = path.resolve(__dirname, "..", "..", "schemas");

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

const cache = new Map();

function loadSchema(artifactType) {
  if (cache.has(artifactType)) return cache.get(artifactType);
  const schemaPath = path.join(SCHEMA_DIR, `${artifactType}.schema.json`);
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Schema not found for artifact type: ${artifactType}`);
  }
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  const validator = ajv.compile(schema);
  cache.set(artifactType, { schema, validator });
  return cache.get(artifactType);
}

function validateArtifact(artifactType, payload) {
  const { validator } = loadSchema(artifactType);
  const valid = validator(payload);
  return {
    valid,
    errors: valid ? [] : validator.errors.map((error) => ({
      path: error.instancePath || "(root)",
      message: error.message,
      params: error.params,
    })),
  };
}

function listSchemas() {
  if (!fs.existsSync(SCHEMA_DIR)) return [];
  return fs
    .readdirSync(SCHEMA_DIR)
    .filter((name) => name.endsWith(".schema.json"))
    .map((name) => name.replace(".schema.json", ""));
}

module.exports = { validateArtifact, loadSchema, listSchemas };
