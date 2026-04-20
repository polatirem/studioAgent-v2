/**
 * Smart LLM caller with automatic fallback and retry.
 * 
 * Tries providers in order:
 *   1. Groq (fast, free tier)
 *   2. Gemini (generous limits, free tier) — with retry on 503
 * 
 * If a provider fails due to rate limits, token limits, or API errors,
 * it automatically falls back to the next provider.
 */

const { callGroq } = require("./groq");
const { callGemini } = require("./gemini");

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function callWithRetry(fn, name, prompt, options, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn(prompt, options);
    } catch (err) {
      const msg = err.message || "";
      const is503 = msg.includes("503") || msg.includes("high demand") || msg.includes("overloaded");
      const isRetryable = is503 || msg.includes("RESOURCE_EXHAUSTED");

      if (isRetryable && attempt < maxRetries) {
        const delayMs = attempt * 3000; // 3s, 6s, 9s
        console.warn(`[SmartLLM] ${name} attempt ${attempt} failed (retryable). Retrying in ${delayMs}ms...`);
        await sleep(delayMs);
        continue;
      }
      throw err;
    }
  }
}

async function callSmartLLM(prompt, options = {}) {
  const providers = [
    { name: "groq", fn: callGroq },
    { name: "gemini", fn: callGemini },
  ];

  const errors = [];

  for (const provider of providers) {
    try {
      console.log(`[SmartLLM] Trying ${provider.name}...`);
      const result = await callWithRetry(provider.fn, provider.name, prompt, options);
      console.log(`[SmartLLM] ✔ ${provider.name} succeeded (${result.meta.durationMs}ms)`);
      return result;
    } catch (err) {
      const msg = err.message || "";
      console.warn(`[SmartLLM] ✘ ${provider.name} failed: ${msg.slice(0, 120)}`);
      errors.push({ provider: provider.name, error: msg });
      continue;
    }
  }

  // All providers failed
  const summary = errors.map(e => `${e.provider}: ${e.error.slice(0, 80)}`).join(" | ");
  throw new Error(`All LLM providers failed. ${summary}`);
}

module.exports = { callSmartLLM };
