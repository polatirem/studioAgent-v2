/**
 * studio-agent programmatic API
 *
 * When the package is consumed as a library (require("studio-agent")), this is
 * the surface. The CLI in bin/ is a thin wrapper on top of this.
 */
require("dotenv").config();
const { compile } = require("./pipeline");
const { listSchemas, loadSchema, validateArtifact } = require("./schemas");
const { detectClaudeCli } = require("./llm/claude-code");
const { renderArtifact } = require("./render");
const { ARTIFACT_TYPES } = require("./artifact-types");

module.exports = {
  compile,
  renderArtifact,
  detectClaudeCli,
  listSchemas,
  loadSchema,
  validateArtifact,
  ARTIFACT_TYPES,
};
