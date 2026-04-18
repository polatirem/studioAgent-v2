/**
 * Claude Code LLM wrapper
 *
 * Primary provider: Claude Code CLI
 * Fallback provider: OpenAI API
 *
 * Behavior:
 * - Try Claude first
 * - If Claude fails, automatically fall back to OpenAI
 * - If DISABLE_CLAUDE=1, skip Claude and use OpenAI directly
 * - If both fail, throw a combined error
 */

const { spawn } = require("node:child_process");
const { performance } = require("node:perf_hooks");
const { callOpenAI } = require("./openai");

const DEFAULT_TIMEOUT_MS = 120_000;
const DEFAULT_MODE = "print";

const CLAUDE_CANDIDATES = [
  "claude",
  "claude.exe",
  "C:\\Users\\polat\\.local\\bin\\claude.exe",
];

/**
 * Try running a command once and collect stdout/stderr.
 */
function trySpawn(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      resolve({
        ok: false,
        code: null,
        stdout,
        stderr,
        error,
      });
    });

    child.on("close", (code) => {
      resolve({
        ok: code === 0,
        code,
        stdout,
        stderr,
        error: null,
      });
    });
  });
}

/**
 * Detect which Claude executable is available on this machine.
 */
async function resolveClaudeCommand() {
  for (const candidate of CLAUDE_CANDIDATES) {
    const result = await trySpawn(candidate, ["--version"]);
    if (result.ok) {
      return {
        command: candidate,
        version: result.stdout.trim(),
      };
    }
  }

  throw new Error(
    "Claude Code CLI could not be found. Make sure `claude --version` works in your terminal."
  );
}

/**
 * Check whether the Claude CLI is reachable on PATH or fallback locations.
 * Returns a short diagnostic object; does NOT throw.
 */
async function detectClaudeCli() {
  try {
    const resolved = await resolveClaudeCommand();
    return {
      available: true,
      version: resolved.version,
      command: resolved.command,
    };
  } catch (error) {
    return {
      available: false,
      error: error.message,
    };
  }
}

/**
 * Attempt Claude only.
 */
async function callClaude(prompt, options = {}) {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("callLLM: prompt must be a non-empty string");
  }

  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const startedAt = performance.now();

  const { command } = await resolveClaudeCommand();

  const args = ["--print"];
  if (options.model) {
    args.push("--model", options.model);
  }

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill();
      reject(new Error(`callLLM: timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      if (!killed) {
        reject(
          new Error(
            `callLLM: failed to spawn Claude Code CLI (${error.message})`
          )
        );
      }
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      if (killed) return;

      if (code !== 0) {
        const message =
          stderr.trim() ||
          stdout.trim() ||
          `Claude exited with code ${code} but returned no error text.`;

        return reject(
          new Error(`callLLM: claude exited with code ${code}. ${message}`)
        );
      }

      const durationMs = Math.round(performance.now() - startedAt);

      resolve({
        text: stdout.trim(),
        meta: {
          provider: "claude",
          model: options.model || "default",
          mode: DEFAULT_MODE,
          durationMs,
          promptChars: prompt.length,
          responseChars: stdout.length,
          stderr: stderr.trim() || null,
          command,
        },
      });
    });

    child.stdin.setDefaultEncoding("utf8");
    child.stdin.write(prompt, "utf8");
    child.stdin.end();
  });
}

/**
 * Main LLM call.
 * Try Claude first, fall back to OpenAI if Claude fails.
 * If DISABLE_CLAUDE=1, skip Claude and use OpenAI directly.
 */
async function callLLM(prompt, options = {}) {
  if (process.env.DISABLE_CLAUDE === "1") {
    console.log("⚠️ Claude disabled, using OpenAI...");
    return callOpenAI(prompt, options);
  }

  try {
    return await callClaude(prompt, options);
  } catch (claudeError) {
    try {
      console.log("⚠️ Claude failed, switching to OpenAI...");
      return await callOpenAI(prompt, options);
    } catch (openaiError) {
      throw new Error(
        `callLLM: Claude failed AND OpenAI failed.\nClaude error: ${claudeError.message}\nOpenAI error: ${openaiError.message}`
      );
    }
  }
}

/**
 * Retry once for transient failures.
 */
async function callLLMWithRetry(prompt, options = {}) {
  try {
    return await callLLM(prompt, options);
  } catch (firstError) {
    if (options.noRetry) throw firstError;

    const retryable = /timed out|spawn|exited with code 1|openai/i.test(
      firstError.message
    );

    if (!retryable) {
      throw firstError;
    }

    return callLLM(prompt, { ...options, noRetry: true });
  }
}

module.exports = {
  callLLM,
  callLLMWithRetry,
  detectClaudeCli,
};