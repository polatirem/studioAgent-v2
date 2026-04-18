const OpenAI = require("openai");

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is missing. Set it before using OpenAI.");
  }

  return new OpenAI({ apiKey });
}

async function callOpenAI(prompt, options = {}) {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("callOpenAI: prompt must be a non-empty string");
  }

  const client = getOpenAIClient();
  const model = options.model || "gpt-4.1-mini";
  const startedAt = Date.now();

  const response = await client.chat.completions.create({
    model,
    temperature: 0.2,
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  const text = response.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error("callOpenAI: empty response from OpenAI");
  }

  return {
    text,
    meta: {
      provider: "openai",
      model,
      durationMs: Date.now() - startedAt,
      promptChars: prompt.length,
      responseChars: text.length,
    },
  };
}

module.exports = {
  callOpenAI,
};