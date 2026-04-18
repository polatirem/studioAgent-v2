/**
 * Extract a JSON object from an LLM response.
 *
 * LLMs frequently wrap JSON in markdown fences or add explanatory prose even
 * when instructed not to. This module is the tolerant gateway: it tries hard
 * to recover a valid JSON payload, but refuses to silently accept malformed
 * input.
 */

function stripFences(text) {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function findBalancedJson(text) {
  // Find the first '{' and walk until the matching '}' to isolate a JSON blob
  // even when the LLM adds prose before or after it.
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function extractJson(rawText) {
  if (typeof rawText !== "string" || rawText.length === 0) {
    throw new Error("extractJson: empty response");
  }
  const cleaned = stripFences(rawText);

  // Fast path: the whole response is JSON.
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    // Fall through.
  }

  // Slower path: find the first balanced { ... } block in the response.
  const blob = findBalancedJson(cleaned);
  if (!blob) {
    throw new Error(`extractJson: no JSON object found in response. First 200 chars: ${cleaned.slice(0, 200)}`);
  }
  try {
    return JSON.parse(blob);
  } catch (error) {
    throw new Error(`extractJson: JSON.parse failed (${error.message}). First 200 chars of blob: ${blob.slice(0, 200)}`);
  }
}

module.exports = { extractJson };
