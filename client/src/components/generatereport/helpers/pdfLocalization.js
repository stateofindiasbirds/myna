/**
 * PDF localization helpers.
 *
 * jsPDF can only draw glyphs of embedded fonts and does not shape complex
 * (Indic) scripts. The bundled Gandhi fonts are Latin-only. So, for non-English
 * languages, any text containing Indic characters is rendered by the browser
 * (canvas, using the same Noto fonts as the on-screen report) and placed in the
 * PDF as an image. Latin text/numbers stay as normal vector text, so English
 * PDFs are completely unchanged and year hyperlinks keep working.
 */

const INDIC_RE = /[\u0900-\u0D7F]/;
const PT_TO_MM = 25.4 / 72;
// canvas pixels per PDF point (4 => 288 dpi, crisp when printed)
const SCALE = 4;
const FONT_STACK =
  "'Noto Sans','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Telugu'," +
  "'Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Bengali','Noto Sans Gujarati'," +
  "'Nirmala UI','Mangal','Latha','Vijaya','Tunga','Kartika','Shruti','Vrinda',sans-serif";

export const needsImageText = (value) => INDIC_RE.test(String(value ?? ""));

let scratchCtx = null;
const getCtx = () => {
  if (!scratchCtx) scratchCtx = document.createElement("canvas").getContext("2d");
  return scratchCtx;
};

const toCssColor = (c) => {
  if (c === undefined || c === null || c === false) return "#000000";
  if (typeof c === "string") return c;
  if (typeof c === "number") {
    const v = Math.round(c);
    return `rgb(${v},${v},${v})`;
  }
  if (Array.isArray(c)) {
    if (c.length === 1) return toCssColor(c[0]);
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  return "#000000";
};

/** Make sure the web fonts needed for the given text are loaded before drawing. */
export const preloadScriptFonts = async (texts = []) => {
  try {
    if (typeof document === "undefined" || !document.fonts?.load) return;
    const sample = texts.filter(Boolean).join(" ").slice(0, 2000) || "a";
    await Promise.all([
      document.fonts.load(`400 16px ${FONT_STACK}`, sample),
      document.fonts.load(`700 16px ${FONT_STACK}`, sample),
    ]);
    await document.fonts.ready;
  } catch (e) {
    console.warn("Font preload failed", e);
  }
};

const wrapLine = (ctx, line, maxPx) => {
  if (!maxPx || ctx.measureText(line).width <= maxPx) return [line];
  const words = line.split(/\s+/).filter(Boolean);
  const out = [];
  let cur = "";
  const pushLongWord = (word) => {
    // break a single over-long word by characters
    let chunk = "";
    for (const ch of Array.from(word)) {
      if (ctx.measureText(chunk + ch).width > maxPx && chunk) {
        out.push(chunk);
        chunk = ch;
      } else chunk += ch;
    }
    return chunk;
  };
  words.forEach((w) => {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxPx) {
      cur = test;
    } else {
      if (cur) out.push(cur);
      cur = ctx.measureText(w).width > maxPx ? pushLongWord(w) : w;
    }
  });
  if (cur) out.push(cur);
  return out;
};

const imageCache = new Map();

/**
 * Render text to a transparent PNG.
 * @returns {{dataUrl, alias, wMM, hMM, baselineMM, lineMM, lines}}
 */
export const renderTextImage = ({
  text,
  fontPt = 10,
  bold = false,
  color = "#000000",
  maxWidthMM = 0,
  singleLine = false,
}) => {
  const css = toCssColor(color);
  const key = [text, fontPt, bold ? 1 : 0, css, Math.round(maxWidthMM * 10), singleLine ? 1 : 0].join("|");
  if (imageCache.has(key)) return imageCache.get(key);

  const ctx = getCtx();
  const weight = bold ? 700 : 400;
  const maxPx = maxWidthMM > 0 ? (maxWidthMM / PT_TO_MM) * SCALE : 0;
  let size = fontPt * SCALE;
  const setFont = () => {
    ctx.font = `${weight} ${size}px ${FONT_STACK}`;
  };
  const paragraphs = String(text).split("\n");
  setFont();
  let lines;
  if (singleLine) {
    // shrink (down to 65%) so the text fits on one line
    const minSize = size * 0.65;
    const widest = () => Math.max(...paragraphs.map((p) => ctx.measureText(p).width));
    while (maxPx && widest() > maxPx && size > minSize) {
      size -= 0.5 * SCALE;
      setFont();
    }
    lines = paragraphs;
  } else {
    lines = paragraphs.flatMap((p) => wrapLine(ctx, p, maxPx));
  }
  const lineH = size * 1.45;
  const baseline = size * 1.05;
  const width = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width), 1)) + 4;
  const height = Math.ceil(baseline + (lines.length - 1) * lineH + size * 0.5);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  c.font = ctx.font;
  c.fillStyle = css;
  c.textBaseline = "alphabetic";
  lines.forEach((l, i) => c.fillText(l, 2, baseline + i * lineH));

  const toMM = (px) => (px / SCALE) * PT_TO_MM;
  const result = {
    dataUrl: canvas.toDataURL("image/png"),
    alias: `loc_${imageCache.size}_${width}x${height}`,
    wMM: toMM(width),
    hMM: toMM(height),
    baselineMM: toMM(baseline),
    lineMM: toMM(lineH),
    lines: lines.length,
  };
  imageCache.set(key, result);
  return result;
};

const placeImage = (pdf, img, x, baselineY, align = "left") => {
  let left = x;
  if (align === "center") left = x - img.wMM / 2;
  else if (align === "right") left = x - img.wMM;
  pdf.addImage(img.dataUrl, "PNG", left, baselineY - img.baselineMM, img.wMM, img.hMM, img.alias, "FAST");
};

/**
 * Creates the localization toolkit for one PDF document.
 * For English everything is a transparent pass-through.
 */
export const createPdfLocalizer = (pdf, language = "en") => {
  const enabled = language !== "en";

  /** Drop-in for pdf.text(str, x, y, opts) using the current font size/colour/weight. */
  const text = (str, x, y, opts, imgOpts) => {
    const value = Array.isArray(str) ? str.join("\n") : String(str ?? "");
    if (!enabled || !needsImageText(value)) {
      // jsPDF only wraps when given maxWidth itself, so split long labels here
      const wrapAt = imgOpts?.vectorMaxWidth || imgOpts?.maxWidth;
      const lines = wrapAt && typeof str === "string" ? pdf.splitTextToSize(str, wrapAt) : str;
      return pdf.text(lines, x, y, opts);
    }
    const align = typeof opts === "string" ? opts : opts?.align || "left";
    const maxWidth = imgOpts?.maxWidth || (typeof opts === "object" ? opts?.maxWidth || 0 : 0);
    const font = pdf.getFont();
    const img = renderTextImage({
      text: value,
      fontPt: pdf.getFontSize(),
      bold: font?.fontStyle === "bold",
      color: pdf.getTextColor(),
      maxWidthMM: maxWidth,
    });
    placeImage(pdf, img, x, y, align);
    return pdf;
  };

  const cellMaxWidth = (data, padH) => {
    const { settings, table, column, doc } = data;
    const margin = settings.margin || { left: 14, right: 14 };
    const avail =
      typeof settings.tableWidth === "number"
        ? settings.tableWidth
        : doc.internal.pageSize.getWidth() - margin.left - margin.right;
    const cs =
      settings.columnStyles?.[column.dataKey] ?? settings.columnStyles?.[column.index];
    if (cs && typeof cs.cellWidth === "number") return cs.cellWidth - padH;
    const cols = table.columns.length;
    if (cols === 1) return avail - padH;
    const share = column.index === 0 ? avail * 0.4 : (avail * 0.6) / (cols - 1);
    return share - padH;
  };

  const localizeCell = (data) => {
    const { cell, section, column } = data;
    const lines = (cell.text || []).map((l) => String(l ?? ""));
    if (!lines.some(needsImageText)) return;
    const fontPt = cell.styles.fontSize || 10;
    const bold = cell.styles.fontStyle === "bold";
    const color = cell.styles.textColor;
    const padH = cell.padding("horizontal");
    const padV = cell.padding("vertical");

    // "Common name \n Scientific name" cell: the scientific name stays vector text,
    // only the localized common name becomes an image (drawn in didDrawCell).
    if (section === "body" && column.index === 0 && lines.length > 1) {
      const img = renderTextImage({
        text: lines[0],
        fontPt,
        bold,
        color,
        maxWidthMM: Math.max(cellMaxWidth(data, padH), 40),
        singleLine: true,
      });
      cell.text = ["", ...lines.slice(1)];
      cell.styles.minCellWidth = Math.max(cell.styles.minCellWidth || 0, img.wMM + padH);
      cell.__loc = { img, sci: true };
      return;
    }

    const img = renderTextImage({
      text: lines.join("\n"),
      fontPt,
      bold,
      color,
      maxWidthMM: cellMaxWidth(data, padH),
    });
    cell.text = [""];
    cell.styles.minCellWidth = Math.max(cell.styles.minCellWidth || 0, img.wMM + padH);
    cell.styles.minCellHeight = Math.max(cell.styles.minCellHeight || 0, img.hMM + padV);
    cell.__loc = { img, sci: false, fontPt };
  };

  const drawCell = (data) => {
    const { cell } = data;
    const loc = cell.__loc;
    if (!loc) return;
    const { img } = loc;
    const padL = cell.padding("left");
    const padR = cell.padding("right");
    const halign = cell.styles.halign || "left";
    let x = cell.x + padL;
    if (halign === "center") x = cell.x + cell.width / 2 - img.wMM / 2;
    else if (halign === "right") x = cell.x + cell.width - padR - img.wMM;

    let top;
    if (loc.sci) {
      // matches the fixed layout used by generateCustomFirstCellWithScientificName
      top = cell.y + 6.6 - img.baselineMM;
    } else if (cell.styles.valign === "middle") {
      top = cell.y + (cell.height - img.hMM) / 2;
    } else {
      const fontMM = (loc.fontPt || 10) * PT_TO_MM;
      top = cell.y + cell.padding("top") + fontMM * 0.8 - img.baselineMM;
    }
    data.doc.addImage(img.dataUrl, "PNG", x, top, img.wMM, img.hMM, img.alias, "FAST");
  };

  /** Wrap pdf.autoTable so Indic cell text is rendered as images. */
  const installAutoTable = () => {
    if (!enabled || typeof pdf.autoTable !== "function") return;
    const original = pdf.autoTable.bind(pdf);
    pdf.autoTable = (options) => {
      const onParse = options?.didParseCell;
      const onDraw = options?.didDrawCell;
      return original({
        ...options,
        didParseCell: (data) => {
          if (onParse) onParse(data);
          localizeCell(data);
        },
        didDrawCell: (data) => {
          if (onDraw) onDraw(data);
          drawCell(data);
        },
      });
    };
  };

  return { enabled, text, installAutoTable };
};
