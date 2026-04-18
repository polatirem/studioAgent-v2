# studio-agent — idea file (v2)

> **Version 2.** This is the refined instruction file used to drive iteration 2 of the studio-agent. The original `idea.md` described the pattern at a high level; this version adds the non-negotiable rules that iteration 1 violated.

## Core idea

Most knowledge systems get stuck at one of two ends. At one end, classic retrieval-augmented chat: the user asks, the system answers, the interaction evaporates. At the other end, one-shot document generators: a report, a slide deck, a podcast script is produced once, goes stale the moment the source changes, and has to be hand-rebuilt every time context shifts.

The idea behind studio-agent is a third path: treat artifact production as a first-class, repeatable compile step on top of a knowledge base. The same source yields an executive summary, a quiz, a slide deck, an audio script, an infographic, a worksheet — not by re-prompting from scratch each time, but by running a disciplined pipeline whose contracts, provenance, and lint rules are part of the system.

## Non-negotiable rules

These are the rules that iteration 1 quietly skipped and iteration 2 enforces.

1. **Real LLM calls, not pattern matching.** Every artifact's *content* must be produced by an LLM. Regex and string matching are permitted only for (a) mechanical parsing of the source format (markdown tables, source hashing) and (b) recovering a JSON blob from an LLM response. Any pipeline that generates artifact content from `text.match(/.../)` is a failed iteration.

2. **Generator / Critic pipeline.** Artifact production is a two-step LLM process:
   - **Generator**: drafts an artifact from the knowledge base and the target schema.
   - **Critic**: reviews the draft against the knowledge base, flags hallucinations, schema violations, missing fields, and unsupported claims.
   - **Reviser (optional)**: applies the Critic's report to produce a revised draft.
   The loop repeats up to `maxRevisions` times or until the Critic approves. This discipline is what separates an artifact compiler from a "long chatbot".

3. **Schema contracts.** Every artifact type ships with a JSON Schema. The Generator is handed the schema. The output is validated locally after the LLM pass. Schema violations are visible to the user as warnings.

4. **Grounding and provenance.** Every claim must carry a `sourceReference` pointing to a section of the knowledge base. Every artifact envelope carries `sourcePath`, `sourceHash` (SHA-256 of the source), `schemaVersion`, and `llmCalls`. An artifact without lineage is a failed artifact.

5. **Real output files, not placeholders.** `slide-deck` emits a real `.pptx` (via `pptxgenjs`). `infographic` emits a standalone `.svg`. HTML "reports that look like slides" don't count.

6. **The deliverable is an npm-publishable package.** `package.json` has `bin`, `exports`, `files`, `engines`, `main`, `keywords`. README, LICENSE, ITERATIONS.md ship with the package. `npm pack --dry-run` works. A user can `npm install -g studio-agent` and run `studio-agent compile knowledge-base.md`.

## Artifact family (iteration 2)

Seven types, each with its own schema and its own renderer:

| Type | Output | Audience |
|---|---|---|
| `executive-summary` | `.json` + `.md` | Decision makers |
| `slide-deck` | `.json` + `.pptx` | Presenters |
| `quiz` | `.json` + `.html` | Learners / assessors |
| `faq` | `.json` + `.html` | General readers |
| `worksheet` | `.json` + `.md` | Students |
| `audio-script` | `.json` + `.md` | Podcast / narration pipeline |
| `infographic` | `.json` + `.svg` | Visual abstract for sharing |

Iteration 3 would add: `video-outline`, `lesson-plan`, `comparison-matrix`, `decision-card`, subdomain-specific variants.

## Three-layer architecture

### Layer 1 — Knowledge substrate

The source of truth is the user's `knowledge-base.md` (or a tree of markdown files). This layer is read-only to the compiler.

### Layer 2 — Artifact schemas

Every artifact type has a JSON Schema that defines its contract: required fields, allowed values, minimum item counts, grounding expectations. The schemas live in a single directory (`schemas/`) and are shipped with the package so downstream consumers can validate artifacts themselves.

### Layer 3 — Runtime (Generator / Critic / Renderer)

The runtime is a pipeline:

```
readSource → Generator(LLM) → Critic(LLM) →? Reviser(LLM) → validate(schema) → render(files) → write(provenance)
```

The Generator and Critic are the only LLM-bearing steps. The rest is deterministic.

## Backend choice

Iteration 2 uses the **Claude Code CLI as a subprocess** as the LLM backend. This lets the system run on a user's existing Claude Pro subscription without a separate API key. The tradeoff is per-call subprocess startup latency (~2-4s). Iteration 3 should add the official Anthropic SDK as an alternative backend selected via an environment variable.

The Generator / Critic split is agnostic to the backend. Swapping to the OpenAI API or the Anthropic HTTP API should touch only `src/llm/claude-code.js`.

## Evaluation criteria

Each iteration is evaluated on:

1. **Grounding**: does every claim in every artifact point to a real section of the knowledge base, and does the content there actually support the claim?
2. **Schema fidelity**: do artifacts validate against their schemas without warnings?
3. **Critic usefulness**: does the Critic actually reject bad drafts, or does it rubber-stamp?
4. **Output realism**: does the `.pptx` open in PowerPoint? Does the `.svg` render? Do the HTML files look respectable?
5. **Package hygiene**: does `npm pack --dry-run` produce a sane tarball? Does `studio-agent doctor` detect a missing environment?
6. **Scope-to-depth ratio**: fewer artifact types done well beats many types done poorly.

## What studio-agent is *not*

- Not a generic chatbot. Queries belong to a retrieval layer.
- Not a one-shot "generate a report" button. The goal is a compile pipeline that can re-run when the source changes.
- Not tied to a single language. Prompts tell the LLM to preserve the source language.
- Not a replacement for human review on high-stakes artifacts. Risk tiers and human-in-loop rules are an iteration-3 concern.

## Usage for subsequent iterations

If you are a coding agent reading this file as your task: implement the `README.md` architecture, make the CLI `doctor`, `list-artifacts`, and `compile` commands work, enforce the seven non-negotiable rules above, and ship the package with README, LICENSE, ITERATIONS.md, idea.md. Do not skip the Generator / Critic split. Do not use regex for artifact content. The whole reason we are on iteration 2 is that iteration 1 did both.
