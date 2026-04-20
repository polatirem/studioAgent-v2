const Anthropic = require("@anthropic-ai/sdk");

const DEFAULT_MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 16000;

function getAnthropicClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is missing.");
  }
  return new Anthropic({ apiKey });
}

async function callAnthropic(prompt, options = {}) {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("callAnthropic: prompt must be a non-empty string");
  }

  const client = getAnthropicClient();
  const model = options.model || DEFAULT_MODEL;
  const startedAt = Date.now();

  const stream = client.messages.stream({
    model,
    max_tokens: MAX_TOKENS,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: prompt,
            cache_control: { type: "ephemeral" },
          },
        ],
      },
    ],
  });

  const message = await stream.finalMessage();

  const textBlock = message.content.find((b) => b.type === "text");
  const text = textBlock?.text?.trim();

  if (!text) {
    throw new Error("callAnthropic: empty response from Anthropic API");
  }

  return {
    text,
    meta: {
      provider: "anthropic-api",
      model,
      durationMs: Date.now() - startedAt,
      promptChars: prompt.length,
      responseChars: text.length,
      cacheRead: message.usage?.cache_read_input_tokens ?? 0,
    },
  };
}

module.exports = { callAnthropic };
