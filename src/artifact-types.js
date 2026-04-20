/**
 * Registry of supported artifact types.
 *
 * This list defines what the studio can generate.
 * Each artifact represents a different way of transforming
 * a knowledge base into a usable format.
 *
 * IMPORTANT:
 * - These are NOT just text outputs
 * - Each artifact should map to a real output format
 *   (pptx, svg, docx, etc.) or a render-ready package
 */

const ARTIFACT_TYPES = [
  {
    type: "executive-summary",
    description: "Decision-maker ready summary with findings, evidence, implications, and confidence."
  },

  {
    type: "slide-deck",
    description: "Presentation output rendered as a real .pptx file (not just text)."
  },

  {
    type: "quiz",
    description: "Assessment questions including recall, interpretation, and method selection with answers."
  },

  {
    type: "faq",
    description: "Frequently asked questions derived from the knowledge base with grounded answers."
  },

  {
    type: "worksheet",
    description: "Guided learning tasks with structured prompts and answer key."
  },

  {
    type: "audio-script",
    description: "Narration script formatted for podcast or voice-over production."
  },
  {
  type: "audio-asset",
  description: "Rendered audio output generated as a real .mp3 file from grounded narration content."
  },

  {
    type: "infographic",
    description: "Visual summary rendered as a structured SVG infographic."
  },
  
  {
    type: "jama-graphical-abstract",
    description: "JAMA-style semantic graphical abstract representing study design, results and takeaway with clean aesthetic blocks."
  },
  

  // 🔥 YENİ VE EN KRİTİK EKLEME
  {
    type: "video-package",
    description: "Render-ready video package including storyboard, scene breakdown, narration script, and shot plan."
  },

  {
  type: "video-asset",
  description: "Rendered video output generated as a real .mp4 file from grounded narration content."
  },

  // 🔥 EXTRA (studio seviyesini yükseltir)
  {
    type: "teaching-outline",
    description: "Structured teaching plan for explaining the content step-by-step."
  },

  {
    type: "summary-notes",
    description: "Condensed notes version of the knowledge base for quick review."
  },

  {
    type: "decision-card",
    description: "One-page decision artifact highlighting key metrics, risks, and actions."
  }
];

module.exports = { ARTIFACT_TYPES };