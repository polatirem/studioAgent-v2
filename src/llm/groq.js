const OpenAI = require("openai");

function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing. Set it before using Groq.");
  }

  return new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
  });
}

async function callGroq(prompt, options = {}) {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("callGroq: prompt must be a non-empty string");
  }

  const client = getGroqClient();
  const modelsToTry = [
    options.model || "llama-3.1-8b-instant",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "llama-3.3-70b-versatile",
    "qwen/qwen3-32b",
  ];
  const startedAt = Date.now();
  let response;
  let finalModel = modelsToTry[0];

  for (const model of modelsToTry) {
    try {
      finalModel = model;
      response = await client.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      });
      break; // Success
    } catch (err) {
      const msg = err.message || "";
      const isRecoverable = err.status === 429 || err.status === 413 || err.status === 400
        || msg.includes("Rate limit") || msg.includes("Request too large") || msg.includes("decommissioned");
      if (isRecoverable) {
        console.warn(`[Groq] Model ${model} failed (${err.status || "?"}). Trying next...`);
        continue;
      }
      throw err;
    }
  }

  if (!response) {
    throw new Error("callGroq: All Groq models failed due to rate limits or payload sizes.");
  }

  const text = response.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error("callGroq: empty response from Groq");
  }

  return {
    text,
    meta: {
      provider: "groq",
      model: finalModel,
      durationMs: Date.now() - startedAt,
      promptChars: prompt.length,
      responseChars: text.length,
    },
  };
}

module.exports = {
  callGroq,
};
