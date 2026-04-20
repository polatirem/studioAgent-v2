/**
 * Prompt templates for the Generator-Critic pipeline.
 *
 * These are the only places where human-readable instructions to the LLM live.
 * Keep them tight, schema-aware, and grounded — every artifact must cite its
 * source sections, every claim must be traceable.
 *
 * Contract:
 *   buildGeneratorPrompt({ artifactType, schema, knowledgeBase, extra }) -> string
 *   buildCriticPrompt   ({ artifactType, schema, knowledgeBase, draftJson }) -> string
 *   buildReviserPrompt  ({ artifactType, schema, knowledgeBase, draftJson, criticReport }) -> string
 */

const ARTIFACT_BRIEFS = {
  "executive-summary":
    "A one-page briefing for decision makers. Must contain an overview, key findings with evidence, implications, and recommended actions. Tone: neutral, concise, executive.",

  "slide-deck":
    "A 5-8 slide presentation outline. Each slide has a clear title and 2-4 bullets. Start with a main-message slide, end with an action slide. Include speaker notes.",

  "quiz":
    "A comprehension quiz with 6-10 questions mixing difficulty levels and question types (fact-recall, interpretation, comparison, method-selection, critical-thinking). Every question must have a source-grounded answer.",

  "faq":
    "Frequently asked questions a reader would naturally have about this source. 6-10 items, varying difficulty. Each answer must be grounded in the source.",

  "worksheet":
    "A learning worksheet with 4-6 guided exercises, each tied to a skill (evidence reading, interpretation, method reasoning, communication). Provide an answer key.",

  "audio-script":
    "A two-host podcast narration outline, roughly 3-5 minutes (180-300 seconds). Natural back-and-forth between hosts. Each segment has a timecode, speaker name, and line. Cover the main findings conversationally.",

  "audio-asset":
    "A renderable audio artifact for direct text-to-speech generation. Its content object must include title, audience, status, narration, voiceStyle, targetDuration, and sourceReferences. The narration must be fluent, grounded in the knowledge base, and suitable for direct conversion into a real audio file.",

  "infographic":
    "A visual abstract panel structure. Contains a hero metric, a title/subtitle, and 3-5 panels. Each panel has a heading, a short body sentence, and optionally a metric. Designed for SVG rendering.",

  "jama-graphical-abstract":
    `A JAMA (Journal of the American Medical Association)-style graphical abstract.

REQUIRED STRUCTURE — produce exactly these visualElements in this order:
1. type="context" layoutHint="compact"  — Population or Study Context (who/what was studied, sample size if given)
2. type="method"  layoutHint="compact"  — Study Design or Method (how the study was conducted)
3. type="finding" layoutHint="hero"     — KEY Finding (the single most important result; use metricValue + metricLabel for any numeric result e.g. "62%" / "Retention rate"; add chart if source has comparative numeric data)
4. type="takeaway" layoutHint="wide"    — Meaning / Clinical Implication (what this means for practice, policy, or the field)

If the document provides additional numeric outcomes, add up to 4 more elements of type "metric", "comparison", or "limitation" after the 4 above.

RULES:
- narrativeFlow must be exactly ["Question", "Method", "Findings", "Meaning"] or translated equivalents matching the document language.
- theme.tone: use "clinical" for medical studies, "research" for academic papers, "policy" for reports/policy docs, "business" for industry docs.
- theme.accent: choose a professional color matching the domain (JAMA red #A81E2C for clinical, teal #0D6B8C for research, navy #1A3A5C for policy).
- metricValue and metricLabel are MANDATORY on the "finding" element if ANY numeric result exists in the source.
- iconConcept must be semantically meaningful: choose from person, patient, office, home, burnout, retention, chart, metric, study, finding, takeaway, risk, comparison.
- Use charts (bar or donut) ONLY when the source gives at least 2 comparable numeric values.
- sourceReference on every element must point to the exact section/table of the knowledge base.
- Keep all text in the language of the source document.`,

  "video-package":
    "A render-ready video production package. Must include a clear core message, target duration, narration style, and a structured list of scenes. Each scene must contain: title, goal, visuals (what appears on screen), narration (spoken script), and sourceReference. The result must be production-ready and scene-based, not a plain paragraph. The scenes should form a coherent flow from opening to conclusion.",
  "video-asset":
    "A renderable video artifact for direct video generation. Its content object must include title, audience, status, targetDuration, sourceReferences, and scenes. Use content.scenes as the only scene list. Each scene must include exactly the render-critical fields: title, visuals, narration, and sourceReference. The scenes must form a coherent short video flow and be suitable for direct rendering into a real .mp4 file.",
  "teaching-outline":
    "A structured teaching plan for explaining the source step by step. Must include a learning objective and an ordered set of teaching sections. Each section must explain what will be taught, why it matters, and which part of the source it comes from. The output must be organized for instruction, not just summary.",

  "summary-notes":
    "A condensed quick-review notes artifact. Must present the most important points from the knowledge base in concise, high-signal form. Each key point must remain grounded in the source and be optimized for fast reading rather than detailed explanation.",

  "decision-card":
    "A one-page decision-oriented artifact. Must identify one clear decision or takeaway, explain why it matters, provide grounded evidence, and recommend an action. It should be concise, executive-friendly, and directly tied to the source."
};

const GROUNDING_RULES = `
GROUNDING RULES (non-negotiable):
1. Use ONLY information that is explicitly present in the <knowledge_base>. Do not invent numbers, names, findings, or conclusions.
2. Every claim must include a "sourceReference" field pointing to the section of the knowledge base where it can be verified (e.g., "Dependent Data Analysis", "Descriptive Statistics").
3. If the knowledge base does not contain the information needed for a required field, state that explicitly rather than fabricating content.
4. Do NOT soften, exaggerate, or reinterpret findings. Preserve the exact meaning of the source.
5. If an artifact includes scenes, slides, questions, panels, or sections, each item must remain grounded in the source.
6. For graphical abstracts, choose the visual structure from the source itself. Do not force population/intervention/outcome fields unless the document actually supports that story.
`;

const OUTPUT_RULES = `
OUTPUT RULES:
- Respond with a SINGLE valid JSON object and NOTHING ELSE.
- No markdown fences, no prose before or after, no comments inside the JSON.
- The JSON must match the provided schema exactly.
- Put artifact data under a top-level "content" object unless the schema says otherwise.
- Use ISO-8601 for any date-time fields.
- Keep all text fields in the same language as the source knowledge base (auto-detect).
`;

function buildGeneratorPrompt({ artifactType, schema, knowledgeBase }) {
  const brief =
    ARTIFACT_BRIEFS[artifactType] || `An artifact of type "${artifactType}".`;

  return `You are the GENERATOR in a studio-agent artifact compiler.
Your job: read a knowledge base and draft a single artifact that matches a JSON schema exactly.

<artifact_type>${artifactType}</artifact_type>

<artifact_brief>
${brief}
</artifact_brief>

${GROUNDING_RULES}

${OUTPUT_RULES}

<schema>
${JSON.stringify(schema, null, 2)}
</schema>

<knowledge_base>
${knowledgeBase}
</knowledge_base>

Produce the JSON artifact now. Remember: respond with ONLY the JSON object.`;
}

function buildCriticPrompt({ artifactType, schema, knowledgeBase, draftJson }) {
  return `You are the CRITIC in a studio-agent artifact compiler.
Your job: review a draft artifact against the source knowledge base and the schema. Flag any issue.

<artifact_type>${artifactType}</artifact_type>

<artifact_brief>
${ARTIFACT_BRIEFS[artifactType] || `An artifact of type "${artifactType}".`}
</artifact_brief>

<schema>
${JSON.stringify(schema, null, 2)}
</schema>

<knowledge_base>
${knowledgeBase}
</knowledge_base>

<draft_artifact>
${JSON.stringify(draftJson, null, 2)}
</draft_artifact>

Check the draft for these problems and respond with a JSON report.

CHECKLIST:
1. GROUNDING: Does every claim appear in the knowledge base? Flag hallucinated numbers, invented findings, or sourceReferences that point to non-existent sections.
2. SCHEMA: Does the draft satisfy every required field and constraint in the schema?
3. COMPLETENESS: Are the minItems / minLength / enum constraints respected?
4. CONSISTENCY: Do claims contradict each other or the source?
5. TONE AND SCOPE: Is the artifact written for its intended audience and does it stay within its type brief?
6. STRUCTURE: If this is a structured artifact (slides, scenes, quiz items, panels, worksheet tasks, teaching sections, decision blocks), are the items well-formed and useful instead of vague filler?

Respond with EXACTLY this JSON structure (no prose, no fences):
{
  "approved": <boolean>,
  "severity": "<ok|minor|major|blocking>",
  "issues": [
    {
      "field": "<JSON path, e.g. content.keyFindings[0].claim>",
      "problem": "<short description>",
      "suggestion": "<concrete fix>"
    }
  ],
  "summary": "<one-sentence overall assessment>"
}

If there are no issues, return "approved": true, "severity": "ok", "issues": [].`;
}

function buildReviserPrompt({
  artifactType,
  schema,
  knowledgeBase,
  draftJson,
  criticReport,
}) {
  return `You are the REVISER in a studio-agent artifact compiler.
A CRITIC found issues in a draft artifact. Your job: produce a revised artifact that fixes every reported issue while staying source-grounded.

<artifact_type>${artifactType}</artifact_type>

<artifact_brief>
${ARTIFACT_BRIEFS[artifactType] || `An artifact of type "${artifactType}".`}
</artifact_brief>

<schema>
${JSON.stringify(schema, null, 2)}
</schema>

<knowledge_base>
${knowledgeBase}
</knowledge_base>

<previous_draft>
${JSON.stringify(draftJson, null, 2)}
</previous_draft>

<critic_report>
${JSON.stringify(criticReport, null, 2)}
</critic_report>

${GROUNDING_RULES}

${OUTPUT_RULES}

Apply every fix from the critic report.
If a suggestion would require inventing information that is not in the knowledge base, state the limitation inside the relevant field instead of fabricating.
Preserve valid parts of the previous draft.
Produce the revised JSON artifact now.
Remember: ONLY the JSON object.`;
}

module.exports = {
  buildGeneratorPrompt,
  buildCriticPrompt,
  buildReviserPrompt,
  ARTIFACT_BRIEFS,
};
