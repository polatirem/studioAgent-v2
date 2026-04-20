"use strict";
const fs = require("node:fs");
const path = require("node:path");

// ─── helpers ──────────────────────────────────────────────────────────────────

function esc(t) {
  return String(t ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrap(text, maxChars) {
  const words = String(text ?? "").split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? cur + " " + w : w;
    if (candidate.length <= maxChars) { cur = candidate; }
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function multilineText(x, y, text, maxChars, lineH, opts = {}) {
  const lines = wrap(text, maxChars);
  const fill = opts.fill || "#333";
  const size = opts.size || 13;
  const weight = opts.weight || "normal";
  const anchor = opts.anchor || "start";
  const maxLines = opts.maxLines || 99;
  return lines.slice(0, maxLines).map((l, i) =>
    `<text x="${x}" y="${y + i * lineH}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(l)}</text>`
  ).join("\n");
}

// ─── icon library (inline SVG paths for common concepts) ──────────────────────

const ICONS = {
  "physician-group":   `<circle cx="8" cy="6" r="3" fill="currentColor"/><path d="M2 18v-1c0-3 2.7-5 6-5 1 0 2 .2 2.8.6M15 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2v2l1 1" stroke="currentColor" fill="none" stroke-width="1.5"/>`,
  "hospital-team":     `<rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M12 9v6M9 12h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  "home":              `<path d="M3 10.5L12 3l9 7.5V20H15v-5h-6v5H3z" stroke="currentColor" fill="none" stroke-width="1.5"/>`,
  "office":            `<rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M8 7h8M8 11h5M8 15h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  "burnout":           `<circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M9 9l6 6M15 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  "retention":         `<path d="M12 3v9l5 3" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" stroke-width="1.5"/>`,
  "chart":             `<path d="M4 20V10h4v10H4zM10 20V6h4v14h-4zM16 20v-6h4v6h-4z" fill="currentColor"/>`,
  "caution":           `<path d="M12 2L2 20h20L12 2z" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M12 9v5M12 16v1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  "disparity-groups":  `<circle cx="7" cy="8" r="3" stroke="currentColor" fill="none" stroke-width="1.5"/><circle cx="17" cy="8" r="3" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M1 20c0-3 2.7-5 6-5M18 15c3.3 0 5 2 5 5M11 14l2 2-2 2" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linecap="round"/>`,
  "organizational-culture": `<circle cx="12" cy="8" r="4" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="currentColor" fill="none" stroke-width="1.5"/>`,
  "patient":           `<circle cx="12" cy="6" r="4" fill="currentColor"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" fill="currentColor"/>`,
  "study":             `<path d="M4 4h16v16H4z" stroke="currentColor" fill="none" stroke-width="1.5" rx="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  "finding":           `<circle cx="11" cy="11" r="7" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M16.5 16.5l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  "takeaway":          `<path d="M5 13l4 4L19 7" stroke="currentColor" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  "metric":            `<circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M12 7v5l3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  "comparison":        `<path d="M4 6h7M13 6h7M4 12h7M13 12h7M4 18h7M13 18h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  "default":           `<circle cx="12" cy="12" r="9" stroke="currentColor" fill="none" stroke-width="1.5"/><path d="M12 8v4l2 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
};

function svgIcon(concept, size, color) {
  const d = ICONS[concept] || ICONS["default"];
  const half = size / 2;
  const scale = size / 24;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="color:${color}">
    <g transform="scale(${scale})">${d}</g>
  </svg>`;
}

// ─── chart renderers ───────────────────────────────────────────────────────────

function renderBarChart(data, w, h, accent, title) {
  if (!data || data.length === 0) return "";
  const padL = 12, padR = 8, padT = 22, padB = 24;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;
  const maxVal = Math.max(...data.map(d => d.value), 0.001);
  const barW = Math.min(36, (chartW / data.length) * 0.6);
  const gap = chartW / data.length;

  let out = `<g transform="translate(${padL},${padT})">`;

  if (title) {
    out += `<text x="${chartW/2}" y="-8" font-size="11" font-weight="600" fill="#444" text-anchor="middle">${esc(title)}</text>`;
  }

  // grid lines
  [0, 0.25, 0.5, 0.75, 1].forEach(pct => {
    const gy = chartH * (1 - pct);
    const val = maxVal * pct;
    out += `<line x1="0" y1="${gy}" x2="${chartW}" y2="${gy}" stroke="#e5e7eb" stroke-width="1"/>`;
    if (pct > 0) out += `<text x="-4" y="${gy+4}" font-size="9" fill="#aaa" text-anchor="end">${val % 1 === 0 ? val : val.toFixed(2)}</text>`;
  });

  data.forEach((d, i) => {
    const bh = (d.value / maxVal) * chartH;
    const bx = i * gap + (gap - barW) / 2;
    const by = chartH - bh;
    const color = i === 0 ? accent : (i === 1 ? "#6B7280" : "#9CA3AF");

    out += `<rect x="${bx}" y="${by}" width="${barW}" height="${bh}" fill="${color}" rx="3"/>`;
    out += `<text x="${bx + barW/2}" y="${by - 4}" font-size="11" font-weight="700" fill="${color}" text-anchor="middle">${esc(d.displayValue)}</text>`;

    const labelLines = wrap(d.label, 12);
    labelLines.slice(0,2).forEach((lbl, li) => {
      out += `<text x="${bx + barW/2}" y="${chartH + 12 + li*11}" font-size="9" fill="#555" text-anchor="middle">${esc(lbl)}</text>`;
    });
  });

  out += `</g>`;
  return out;
}

function renderDonutChart(data, w, h, accent, title) {
  if (!data || data.length < 2) return "";
  const cx = w / 2, cy = h / 2 - 10;
  const R = Math.min(w, h) * 0.3;
  const stroke = R * 0.55;

  const total = data.reduce((s, d) => s + d.value, 0) || 100;
  const circ = 2 * Math.PI * R;

  let out = "";
  if (title) {
    out += `<text x="${cx}" y="16" font-size="11" font-weight="600" fill="#444" text-anchor="middle">${esc(title)}</text>`;
  }

  let offset = 0;
  data.forEach((d, i) => {
    const fraction = d.value / total;
    const len = fraction * circ;
    const colors = [accent, "#9CA3AF", "#D1D5DB", "#374151"];
    out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="${stroke}" stroke-dasharray="${len} ${circ}" transform="rotate(${offset * 360 / total - 90} ${cx} ${cy})"/>`;
    offset += d.value;
  });

  // center label
  out += `<text x="${cx}" y="${cy-6}" font-size="22" font-weight="900" fill="#1F2937" text-anchor="middle">${esc(data[0].displayValue)}</text>`;
  out += `<text x="${cx}" y="${cy+12}" font-size="10" fill="#6B7280" text-anchor="middle">${esc(data[0].label)}</text>`;

  // legend
  data.forEach((d, i) => {
    const colors = [accent, "#9CA3AF", "#D1D5DB", "#374151"];
    const lx = 10 + i * (w / data.length);
    out += `<rect x="${lx}" y="${h - 20}" width="10" height="10" fill="${colors[i % colors.length]}" rx="2"/>`;
    out += `<text x="${lx + 13}" y="${h - 11}" font-size="10" fill="#555">${esc(d.label)} ${esc(d.displayValue)}</text>`;
  });

  return out;
}

// ─── layout engine ─────────────────────────────────────────────────────────────

const W = 1200;
const H = 780;
const MARGIN = 28;
const HEADER_H = 72;
const TITLE_H = 90;
const CONTENT_Y = HEADER_H + TITLE_H + 8;
const CONTENT_H = H - CONTENT_Y - 48; // 48 = footer
const GAP = 10;

/**
 * Assign grid cells to visual elements based on layoutHint + type priority.
 * Grid: 3 columns, multi-row. Each element occupies 1 col or 2 cols (wide/hero).
 */
function assignLayout(elements) {
  const colW = (W - 2 * MARGIN - 2 * GAP) / 3;
  const slots = [];
  let col = 0;
  let rowIndex = 0;

  // Calculate how many rows we need
  const rowStarts = [0]; // track which elements start a new row
  let tempCol = 0;
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    const isWide = ["wide", "hero", "takeaway"].includes(el.layoutHint);
    const span = isWide ? 2 : 1;
    if (tempCol + span > 3) {
      rowStarts.push(i);
      tempCol = 0;
    }
    tempCol += span;
  }
  const totalRows = rowStarts.length;
  const ROW_GAP = 10;
  const rowH = Math.floor((CONTENT_H - (totalRows - 1) * ROW_GAP) / totalRows);

  col = 0;
  rowIndex = 0;

  for (const el of elements) {
    const isWide = ["wide", "hero", "takeaway"].includes(el.layoutHint);
    const span = isWide ? 2 : 1;

    if (col + span > 3) { rowIndex++; col = 0; }

    const y = CONTENT_Y + rowIndex * (rowH + ROW_GAP);

    slots.push({
      el,
      x: MARGIN + col * (colW + GAP),
      y,
      w: span * colW + (span - 1) * GAP,
      h: rowH,
      span,
    });
    col += span;
  }

  // If leftover cols on last row's last element, make it fill
  if (slots.length > 0 && col < 3) {
    const last = slots[slots.length - 1];
    const remaining = 3 - (col - last.span);
    last.w = remaining * colW + (remaining - 1) * GAP;
  }

  return { slots, colW };
}

function renderElement(slot, accent, support) {
  const { el, x, y, w, h } = slot;
  const PAD = 16;
  const iw = w - PAD * 2;

  // Colors based on type
  const typeColors = {
    context:    { bg: "#FFFFFF", header: accent,   headerText: "#FFFFFF" },
    population: { bg: "#FFFFFF", header: support,  headerText: "#FFFFFF" },
    method:     { bg: "#FFFFFF", header: "#374151", headerText: "#FFFFFF" },
    finding:    { bg: "#FFF8F8", header: accent,   headerText: "#FFFFFF" },
    takeaway:   { bg: accent,    header: "none",   headerText: "#FFFFFF" },
    metric:     { bg: "#F8FAFE", header: support,  headerText: "#FFFFFF" },
    comparison: { bg: "#FFFFFF", header: "#4B5563", headerText: "#FFFFFF" },
    chart:      { bg: "#FFFFFF", header: accent,   headerText: "#FFFFFF" },
    evidence:   { bg: "#F9FAFB", header: "#6B7280", headerText: "#FFFFFF" },
    limitation: { bg: "#FFFBEB", header: "#92400E", headerText: "#FFFFFF" },
  };
  const tc = typeColors[el.type] || typeColors.context;
  const HEADER_BOX_H = 36;

  let svg = "";

  // Card shadow + bg
  svg += `<filter id="sh${el.type}${x}">
    <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0001"/>
  </filter>`;
  svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${tc.bg}" filter="url(#sh${el.type}${x})" stroke="#E5E7EB" stroke-width="1"/>`;

  // Colored header bar
  if (tc.header !== "none") {
    svg += `<rect x="${x}" y="${y}" width="${w}" height="${HEADER_BOX_H}" rx="10" fill="${tc.header}"/>`;
    svg += `<rect x="${x}" y="${y + HEADER_BOX_H - 10}" width="${w}" height="10" fill="${tc.header}"/>`;
    svg += `<text x="${x + PAD}" y="${y + HEADER_BOX_H - 10}" font-size="13" font-weight="700" fill="${tc.headerText}" letter-spacing="1">${esc(el.heading.toUpperCase())}</text>`;
  }

  let curY = y + HEADER_BOX_H + PAD;

  // Metric value pill (big number)
  if (el.metricValue || el.metricLabel) {
    if (el.metricValue) {
      svg += `<text x="${x + PAD}" y="${curY + 32}" font-size="42" font-weight="900" fill="${accent}">${esc(el.metricValue)}</text>`;
      curY += 50;
    }
    if (el.metricLabel) {
      svg += `<text x="${x + PAD}" y="${curY}" font-size="12" fill="#6B7280">${esc(el.metricLabel)}</text>`;
      curY += 20;
    }
    curY += 8;
  }

  // Icon (top-right)
  if (el.iconConcept) {
    const ic = ICONS[el.iconConcept] || ICONS["default"];
    const iconSize = 36;
    const iconX = x + w - PAD - iconSize;
    const iconY = y + HEADER_BOX_H + PAD;
    const accentColor = tc.header === "none" ? "#FFFFFF" : accent;
    svg += `<g transform="translate(${iconX},${iconY})" style="color:${accentColor}" opacity="0.35">
      <svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24">
        <g transform="scale(${iconSize/24})">${ic}</g>
      </svg>
    </g>`;
  }

  // Body text
  const bodyMaxChars = Math.floor(iw / 7.3);
  const lineH = 17;
  const textColor = tc.bg === accent ? "#FFFFFF" : "#374151";
  const bodyLines = wrap(el.text, bodyMaxChars);
  const availableH = h - (curY - y) - PAD - (el.chart ? 180 : 0);
  const maxBodyLines = Math.max(1, Math.floor(availableH / lineH));

  bodyLines.slice(0, maxBodyLines).forEach((line, i) => {
    svg += `<text x="${x + PAD}" y="${curY + i * lineH}" font-size="13" fill="${textColor}">${esc(line)}</text>`;
  });
  curY += Math.min(bodyLines.length, maxBodyLines) * lineH + 12;

  // Chart
  if (el.chart && el.chart.data && el.chart.data.length > 0 && el.chart.type !== "none") {
    const chartAreaH = h - (curY - y) - PAD - 4;
    const chartAreaW = iw;

    if (chartAreaH > 80) {
      svg += `<g transform="translate(${x + PAD}, ${curY})">`;
      if (el.chart.type === "donut" || el.chart.type === "pie") {
        svg += renderDonutChart(el.chart.data, chartAreaW, chartAreaH, accent, el.chart.title);
      } else {
        svg += renderBarChart(el.chart.data, chartAreaW, chartAreaH, accent, el.chart.title);
      }
      svg += `</g>`;
    }
  }

  return svg;
}

// ─── main renderer ─────────────────────────────────────────────────────────────

function buildSvg(artifact) {
  const c = artifact.content || {};
  const theme = c.theme || {};
  const accent  = theme.accent  || "#A81E2C";
  const support = theme.support || "#2563EB";
  const bg      = theme.background || "#F3F4F6";
  const elements = Array.isArray(c.visualElements) ? c.visualElements : [];
  const title    = c.title || "Graphical Abstract";
  const subtitle = c.subtitle || "";
  const deckLabel = c.deckLabel || "Visual Abstract";

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <style>
      text { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
    </style>
  </defs>`;

  // Background
  svg += `<rect width="${W}" height="${H}" fill="${bg}"/>`;

  // Header bar
  svg += `<rect x="0" y="0" width="${W}" height="${HEADER_H}" fill="${accent}"/>`;
  svg += `<text x="${MARGIN}" y="${HEADER_H - 20}" font-size="28" font-weight="900" fill="#FFFFFF" letter-spacing="-0.5">${esc(deckLabel)}</text>`;

  // Narrative flow pills
  if (Array.isArray(c.narrativeFlow)) {
    const short = c.narrativeFlow.map(s => s.split(":")[0].trim());
    const pillW = 160;
    const totalW = short.length * pillW + (short.length - 1) * 8;
    let px = W - MARGIN - totalW;
    short.forEach((label, i) => {
      const isLast = i === short.length - 1;
      const pillBg = isLast ? "#FFFFFF" : "rgba(255,255,255,0.25)";
      const pillTxt = isLast ? accent : "#FFFFFF";
      svg += `<rect x="${px}" y="20" width="${pillW}" height="28" rx="14" fill="${pillBg}"/>`;
      svg += `<text x="${px + pillW/2}" y="38" font-size="11" font-weight="600" fill="${pillTxt}" text-anchor="middle">${esc(label)}</text>`;
      if (!isLast) {
        svg += `<path d="M${px+pillW+2} 34 l6-4 l-6-4" stroke="rgba(255,255,255,0.5)" fill="none" stroke-width="1.5"/>`;
      }
      px += pillW + 8 + 8;
    });
  }

  // Title area
  svg += `<rect x="0" y="${HEADER_H}" width="${W}" height="${TITLE_H}" fill="#FFFFFF"/>`;
  svg += `<rect x="0" y="${HEADER_H + TITLE_H - 3}" width="${W}" height="3" fill="${accent}"/>`;

  const titleLines = wrap(title, 90);
  titleLines.slice(0, 2).forEach((l, i) => {
    svg += `<text x="${MARGIN}" y="${HEADER_H + 34 + i * 30}" font-size="22" font-weight="700" fill="#111827">${esc(l)}</text>`;
  });
  if (subtitle) {
    svg += `<text x="${MARGIN}" y="${HEADER_H + TITLE_H - 18}" font-size="13" fill="#6B7280">${esc(subtitle.substring(0, 130))}</text>`;
  }

  // Content panels
  const { slots } = assignLayout(elements);
  for (const slot of slots) {
    svg += renderElement(slot, accent, support);
  }

  // Footer
  const footerY = H - 36;
  svg += `<rect x="0" y="${footerY}" width="${W}" height="${H - footerY}" fill="rgba(0,0,0,0.04)"/>`;
  const refs = Array.isArray(c.sourceReferences) ? c.sourceReferences : [];
  if (refs.length > 0) {
    svg += `<text x="${MARGIN}" y="${footerY + 22}" font-size="10" fill="#9CA3AF">${esc("Source: " + refs[0].substring(0, 120))}</text>`;
  }
  svg += `<text x="${W - MARGIN}" y="${footerY + 22}" font-size="10" fill="#9CA3AF" text-anchor="end">Studio Agent • AI-Generated Graphical Abstract</text>`;

  svg += `</svg>`;
  return svg;
}

// ─── PNG export via sharp ──────────────────────────────────────────────────────

async function svgToPng(svgContent, outPath) {
  const sharp = require("sharp");
  const buf = Buffer.from(svgContent, "utf8");
  await sharp(buf).png().toFile(outPath);
}

// ─── PDF export via pdfkit ────────────────────────────────────────────────────

async function svgToPdf(svgContent, pngPath, pdfPath) {
  const PDFDocument = require("pdfkit");
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [W * 0.75, H * 0.75], // 72dpi → 0.75 scale
      margin: 0,
      info: { Title: "JAMA Graphical Abstract", Producer: "Studio Agent" }
    });
    const stream = fs.createWriteStream(pdfPath);
    doc.pipe(stream);
    // Embed the PNG at full page size
    doc.image(pngPath, 0, 0, { width: W * 0.75, height: H * 0.75 });
    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });
}

// ─── main export ──────────────────────────────────────────────────────────────

async function renderJamaGraphicalAbstractSvg(artifact, outDir) {
  fs.mkdirSync(outDir, { recursive: true });

  const svgContent = buildSvg(artifact);
  const baseName = "jama-graphical-abstract";

  const svgPath = path.join(outDir, `${baseName}.svg`);
  const pngPath = path.join(outDir, `${baseName}.png`);
  const pdfPath = path.join(outDir, `${baseName}.pdf`);

  // Write SVG
  fs.writeFileSync(svgPath, svgContent, "utf8");

  // Write PNG
  try {
    await svgToPng(svgContent, pngPath);
  } catch (e) {
    console.warn("PNG export failed:", e.message);
  }

  // Write PDF (needs PNG first)
  try {
    if (fs.existsSync(pngPath)) {
      await svgToPdf(svgContent, pngPath, pdfPath);
    }
  } catch (e) {
    console.warn("PDF export failed:", e.message);
  }

  const outputs = [svgPath];
  if (fs.existsSync(pngPath)) outputs.push(pngPath);
  if (fs.existsSync(pdfPath)) outputs.push(pdfPath);
  return outputs;
}

module.exports = { renderJamaGraphicalAbstractSvg };
