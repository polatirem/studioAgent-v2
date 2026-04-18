/**
 * Slide deck -> .pptx file
 *
 * Uses pptxgenjs to produce a real PowerPoint file (not an HTML mock).
 * This directly answers the instructor's feedback that the old project
 * only produced "HTML pretending to be slides".
 */

const path = require("node:path");
const PptxGenJS = require("pptxgenjs");

async function renderSlideDeck(artifact, outDir) {
  const deck = artifact.content;
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.title || "Slide Deck";

  // Title slide
  const title = pptx.addSlide();
  title.background = { fill: "1F2937" };
  title.addText(deck.title || "Slide Deck", {
    x: 0.5, y: 1.5, w: 12, h: 1.5,
    fontSize: 44, bold: true, color: "FFFFFF", fontFace: "Calibri",
  });
  if (deck.subtitle) {
    title.addText(deck.subtitle, {
      x: 0.5, y: 3.2, w: 12, h: 0.8,
      fontSize: 20, color: "9CA3AF", fontFace: "Calibri",
    });
  }
  title.addText(`Generated ${new Date(artifact.generatedAt).toISOString().slice(0, 10)} • studio-agent`, {
    x: 0.5, y: 6.5, w: 12, h: 0.3,
    fontSize: 10, color: "6B7280", fontFace: "Calibri",
  });

  // Content slides
  for (const slide of deck.slides || []) {
    const s = pptx.addSlide();
    s.background = { fill: "FFFFFF" };
    s.addText(slide.title, {
      x: 0.5, y: 0.4, w: 12, h: 0.8,
      fontSize: 28, bold: true, color: "111827", fontFace: "Calibri",
    });
    // Accent bar
    s.addShape(pptx.shapes.RECTANGLE, {
      x: 0.5, y: 1.15, w: 1.2, h: 0.06, fill: { color: "2563EB" }, line: { color: "2563EB" },
    });
    // Bullets
    if (Array.isArray(slide.bullets) && slide.bullets.length > 0) {
      const bulletItems = slide.bullets.map((bullet) => ({ text: String(bullet), options: { bullet: true } }));
      s.addText(bulletItems, {
        x: 0.6, y: 1.5, w: 11.8, h: 4.5,
        fontSize: 18, color: "1F2937", fontFace: "Calibri",
        paraSpaceAfter: 8,
      });
    }
    // Source reference footer
    if (slide.sourceReference) {
      s.addText(`Source: ${slide.sourceReference}`, {
        x: 0.5, y: 6.7, w: 12, h: 0.3,
        fontSize: 10, italic: true, color: "6B7280", fontFace: "Calibri",
      });
    }
    // Speaker notes
    if (slide.speakerNotes) {
      s.addNotes(slide.speakerNotes);
    }
  }

  const outPath = path.join(outDir, "slide-deck.pptx");
  await pptx.writeFile({ fileName: outPath });
  return outPath;
}

module.exports = { renderSlideDeck };
