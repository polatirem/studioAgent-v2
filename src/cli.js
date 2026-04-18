/**
 * studio-agent CLI
 *
 * Commands:
 *   compile <knowledge-base.md> [--artifact <type>] [--out <dir>]
 *     -> Runs the Generator-Critic pipeline and writes artifacts to <out>.
 *
 *   list-artifacts
 *     -> Prints the supported artifact types and their descriptions.
 *
 *   doctor
 *     -> Checks environment readiness (Claude Code installed, PATH set,
 *        dependencies present). Useful for "why does nothing work?" moments.
 */

const path = require("node:path");
const fs = require("node:fs");
const { Command } = require("commander");
const { detectClaudeCli } = require("./llm/claude-code");
const { ARTIFACT_TYPES } = require("./artifact-types");

const pkg = require("../package.json");

function buildProgram() {
  const program = new Command();

  program
    .name("studio-agent")
    .description("Compile a knowledge base into reusable, source-grounded artifacts using a Generator-Critic LLM pipeline.")
    .version(pkg.version);

  program
    .command("compile")
    .description("Compile a knowledge base into one or all artifact types.")
    .argument("<knowledge-base>", "Path to the knowledge-base markdown file.")
    .option("-a, --artifact <type>", "Artifact type to generate. Use 'all' to generate everything.", "all")
    .option("-o, --out <dir>", "Output directory for generated artifacts.", "./outputs")
    .option("--no-critic", "Skip the Critic pass (faster, but less rigorous).")
    .option("--max-revisions <n>", "Maximum Generator->Critic->Reviser cycles per artifact.", "2")
    .action(async (knowledgeBase, options) => {
      const { compile } = require("./pipeline");
      const absSource = path.resolve(knowledgeBase);
      const absOut = path.resolve(options.out);

      if (!fs.existsSync(absSource)) {
        console.error(`✘ Knowledge base not found: ${absSource}`);
        process.exit(1);
      }

      // Environment check up front so the user doesn't wait for a failure mid-pipeline.
      const cli = await detectClaudeCli();
      if (!cli.available) {
        console.error("✘ Claude Code CLI is not available on PATH.");
        console.error("  Install: irm https://claude.ai/install.ps1 | iex (Windows)");
        console.error("  Or:      curl https://claude.ai/install.sh | bash (macOS/Linux)");
        console.error(`  Details: ${cli.error}`);
        process.exit(1);
      }

      fs.mkdirSync(absOut, { recursive: true });

      const requested = options.artifact === "all"
        ? ARTIFACT_TYPES.map((entry) => entry.type)
        : [options.artifact];

      for (const type of requested) {
        const known = ARTIFACT_TYPES.find((entry) => entry.type === type);
        if (!known) {
          console.error(`✘ Unknown artifact type: ${type}. Use 'studio-agent list-artifacts'.`);
          process.exit(1);
        }
      }

      try {
        const report = await compile({
          sourcePath: absSource,
          outDir: absOut,
          artifactTypes: requested,
          useCritic: options.critic !== false,
          maxRevisions: Number(options.maxRevisions) || 2,
        });
        console.log("");
        console.log(`✔ Compiled ${report.artifacts.length} artifact(s).`);
        for (const artifact of report.artifacts) {
          console.log(`  - ${artifact.type.padEnd(20)} ${artifact.outPath}`);
        }
        console.log("");
        console.log(`  Total LLM calls:  ${report.stats.llmCalls}`);
        console.log(`  Total duration:   ${(report.stats.durationMs / 1000).toFixed(1)}s`);
      } catch (error) {
        console.error(`✘ Compile failed: ${error.message}`);
        if (process.env.DEBUG) console.error(error.stack);
        process.exit(1);
      }
    });

  program
    .command("list-artifacts")
    .description("List supported artifact types.")
    .action(() => {
      console.log("Supported artifact types:");
      console.log("");
      for (const entry of ARTIFACT_TYPES) {
        console.log(`  ${entry.type.padEnd(20)} ${entry.description}`);
      }
    });

  program
    .command("doctor")
    .description("Check environment readiness.")
    .action(async () => {
      console.log("studio-agent doctor");
      console.log("");
      console.log(`  Node.js:       ${process.version}`);
      console.log(`  Package:       ${pkg.name}@${pkg.version}`);

      const cli = await detectClaudeCli();
      if (cli.available) {
        console.log(`  Claude Code:   ✔ ${cli.version}`);
      } else {
        console.log(`  Claude Code:   ✘ not found (${cli.error})`);
        console.log("");
        console.log("  To install:");
        console.log("    Windows:     irm https://claude.ai/install.ps1 | iex");
        console.log("    macOS/Linux: curl https://claude.ai/install.sh | bash");
        console.log("");
        console.log("  After install, restart your terminal and run 'claude --version'.");
      }

      console.log("");
      console.log(`  Ready: ${cli.available ? "yes" : "no"}`);
      process.exit(cli.available ? 0 : 1);
    });

  return program;
}

module.exports = { buildProgram, ARTIFACT_TYPES };

if (require.main === module || require.main?.filename?.endsWith("studio-agent")) {
  buildProgram().parseAsync(process.argv).catch((error) => {
    console.error(`✘ ${error.message}`);
    process.exit(1);
  });
}
