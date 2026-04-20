/**
 * Gemini LLM wrapper
 * Uses @google/genai SDK with GEMINI_API_KEY from environment.
 * Handles Unicode safely by using the `contents` array format.
 */

const { GoogleGenAI } = require("@google/genai");
const { performance } = require("node:perf_hooks");

async function callGemini(prompt, options = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Set it in your .env file.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = options.model || "gemini-2.0-flash";
  const t0 = performance.now();

  // Use the parts/contents array format so the SDK handles
  // unicode (multi-byte chars like ← ≥ etc.) correctly
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    config: {
      temperature: 0.2,
      maxOutputTokens: 8192,
    },
  });

  const text = response.text;

  if (!text || text.trim().length === 0) {
    throw new Error("Gemini returned an empty response.");
  }

  const durationMs = Math.round(performance.now() - t0);

  return {
    text: text.trim(),
    meta: {
      provider: "gemini",
      model,
      durationMs,
      promptChars: prompt.length,
      responseChars: text.length,
    },
  };
}

module.exports = { callGemini };
