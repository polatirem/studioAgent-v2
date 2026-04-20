const fs = require("node:fs");
const path = require("node:path");
const mammoth = require("mammoth");

/**
 * Reads a file and extracts text based on its extension.
 * Supports: .md, .txt, .pdf, .docx, .doc
 */
async function parseDocument(sourcePath) {
  const ext = path.extname(sourcePath).toLowerCase();

  if (ext === ".pdf") {
    try {
      const dataBuffer = fs.readFileSync(sourcePath);
      // pdf-parse v2 exports named class PDFParse
      const pdfParseLib = require("pdf-parse");
      // v2 API: class-based
      if (pdfParseLib.PDFParse) {
        const parser = new pdfParseLib.PDFParse({ data: dataBuffer });
        const result = await parser.getText();
        await parser.destroy();
        return result.text || "";
      }
      // v1 fallback: default export is a function
      if (typeof pdfParseLib === "function") {
        const result = await pdfParseLib(dataBuffer);
        return result.text || "";
      }
      throw new Error("pdf-parse: no usable API found");
    } catch (err) {
      throw new Error(`Failed to parse PDF document: ${err.message}`);
    }
  }

  if (ext === ".docx" || ext === ".doc") {
    try {
      const result = await mammoth.extractRawText({ path: sourcePath });
      return result.value || "";
    } catch (err) {
      throw new Error(`Failed to parse Word document: ${err.message}`);
    }
  }

  // Default: plain text, markdown, csv, etc.
  return fs.readFileSync(sourcePath, "utf8");
}

module.exports = { parseDocument };
