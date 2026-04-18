# Iteration Log

> This log documents the Karpathy-style autoresearch loop described in `task.md`:
> **instruction → agent output → evaluation → refined instruction → agent output …**
>
> Each iteration records what the coding agent produced, how it was evaluated
> against the knowledge base, which issues surfaced, and how `idea.md` or the
> agent prompt was refined to produce the next iteration.

---

## Iteration 1 — regex-based MVP

**Repository:** `github.com/polatirem/studio-agent-mvp`
**Date:** prior to the instructor review
**Method:** `idea.md` was handed to a coding agent as-is. Agent produced a single-file Node.js implementation.

### What the agent produced

- One-file compiler (`src/compiler.js`, 1938 lines)
- Six artifact types: executive-summary, insight-brief, comparison-matrix, faq, quiz, worksheet
- JSON output + HTML report (`outputs/report.html`)
- A second CLI entry (`src/studio-server.js`) serving a browser studio UI over raw `http`
- JSON Schemas for every artifact type
- Confidence scoring and lint checks

### Evaluation against `knowledge-base.md`

The system produced artifacts, and those artifacts were internally consistent. **But** every "analysis" was driven by hard-coded regex patterns keyed to the exact Turkish headings of the statistical report (`SECTION_CATALOG = [{ pattern: /BA.{0,6}IMSIZ TEK GRUP/i }, …]`). Any structural change in the source — a different language, a renamed section, a new finding type — would break the pipeline silently. There was no LLM call anywhere.

### Instructor feedback (summarized)

1. No real LLM. Everything is regex and string matching.
2. Video, audio, infographic artifacts missing.
3. Slide "deck" is actually a JSON file and an HTML view; no real presentation file.
4. Quiz and FAQ outputs are heavily source-format-dependent.
5. Raw `http` module used instead of a framework.
6. Not an npm-publishable package (no `bin`, no `exports`, no `files`, no README).
7. "Kodun hacmi büyük ama derinliği az." Volume without depth.

### Root cause

`idea.md` described the pattern at a high level but did not say "you MUST use an LLM". The agent took the path of least resistance and implemented the extraction layer with regex. The loop was stopped here — the task explicitly expected the first iteration to be imperfect and the `idea.md` to be refined before the next run.

---

## Iteration 2 — Generator/Critic LLM pipeline

**Repository:** `studio-agent-v2/`
**Date:** this iteration
**Method:** `idea.md` was rewritten with hard requirements that iteration 1 had quietly skipped. A clean repo was built from scratch around those requirements.

### What changed in `idea.md`

Added (or tightened) the following constraints:

- **Hard rule:** every artifact's content MUST be produced by an LLM call. Regex and string matching are allowed only for structural parsing (markdown tables, source-hash computation), never for artifact content.
- **Generator / Critic split:** artifact production must be a two-step LLM pipeline — one LLM drafts, a second LLM reviews for grounding and schema. A third optional LLM pass revises based on the Critic's report.
- **Artifact family expanded:** added `audio-script` and `infographic` as first-class artifact types.
- **Output format rules:** slide deck must be a real `.pptx` file (not HTML pretending to be slides); infographic must be a standalone SVG.
- **Package structure:** the deliverable is an npm-publishable package. `bin`, `exports`, `files`, `engines`, `main`, `keywords` must be set. README, LICENSE, ITERATIONS.md must ship with the package.
- **No regex in the artifact generation path:** the only regex allowed is in (a) the source-hash / markdown-structure parsing layer, which is purely mechanical, and (b) the tolerant JSON extractor that recovers a JSON blob from LLM output.

### Agent output

Fresh repo with the architecture described in `README.md`. All JS modules pass `node --check`. All JSON Schemas are valid. Every artifact goes through Generator → Critic → (optional) Reviser. Claude Code is the LLM backend — no separate API key required.

### Evaluation against `knowledge-base.md`

To be completed after the first end-to-end run. Evaluation criteria:

1. Does every artifact cite real sections of the knowledge base (`sourceReference` fields)?
2. Do the numbers in the artifacts match the numbers in the source?
3. Does the Critic actually catch issues, or does it rubber-stamp the Generator's output?
4. Does the `.pptx` open cleanly in PowerPoint / Google Slides?
5. Does the SVG render correctly in a browser?
6. Does `npm pack --dry-run` produce a sensible tarball?

### Known limitations

- **Subprocess latency:** each LLM call spawns a `claude` subprocess (~2-4s startup). A 7-artifact run with Critic costs ~14-21 LLM calls and 30-90s wall-clock. Acceptable for batch use; not real-time.
- **Pro-plan session limits:** Claude Pro has usage caps. A full compile-all run uses a meaningful chunk of the quota.
- **TTS is out of scope:** `audio-script` produces the narration *text*; turning it into a real audio file requires an external TTS engine (OpenAI TTS, ElevenLabs, etc.).

---

## What iteration 3 would do (if continued)

- Replace Claude Code subprocess with the official Anthropic SDK once an API key is available. Same prompts, lower latency, easier CI.
- Add actual TTS rendering for `audio-script` via an optional dependency.
- Add a `re-render` subcommand that detects stale artifacts via source hash diff.
- Add subdomain-specific artifact presets (clinical / legal / educational), as `idea.md` originally hinted.
- Ship an eval suite that compares Critic reports against a human-labeled ground truth.
