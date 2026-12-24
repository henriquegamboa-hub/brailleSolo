import { DOT_GRID, hasDot, pointsCode } from "./dots";
import { downloadBlob } from "./files";
import { cellsOf, displayChar } from "./format";
import type { BrailleTable } from "./types";

type PdfTheme = "dark" | "light";

type Rgb = readonly [number, number, number];

type Palette = {
  page: Rgb;
  cell: Rgb;
  border: Rgb;
  ink: Rgb;
  muted: Rgb;
  accent: Rgb;
  dot: Rgb;
};

function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** Couleurs de styles.css : page papier, cellule, points actifs et repos. */
const PALETTES: Record<PdfTheme, Palette> = {
  dark: {
    page: rgb("#1c1f1a"),
    cell: rgb("#121410"),
    border: rgb("#2e322c"),
    ink: rgb("#f3efe6"),
    muted: rgb("#e4dfd4"),
    accent: rgb("#e2a45a"),
    dot: rgb("#4a4e46"),
  },
  light: {
    page: rgb("#fffdf8"),
    cell: rgb("#f3efe6"),
    border: rgb("#e0d9cc"),
    ink: rgb("#1c1a16"),
    muted: rgb("#908a82"),
    accent: rgb("#8d4f14"),
    dot: rgb("#c9c1b3"),
  },
};

function paint(color: Rgb, stroke = false): string {
  return `${color.map((channel) => channel.toFixed(3)).join(" ")} ${stroke ? "RG" : "rg"}`;
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CELL_W = 48;
const CELL_H = 86;
const CELL_GAP = 8;
const COLS = 10;

/** Octets WinAnsi pour les signes de la table Igel et la ponctuation du PDF. */
const WINANSI: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "ƒ": 0x83,
  "„": 0x84,
  "…": 0x85,
  "†": 0x86,
  "‡": 0x87,
  ˆ: 0x88,
  "‰": 0x89,
  Š: 0x8a,
  "‹": 0x8b,
  Œ: 0x8c,
  Ž: 0x8e,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  "˜": 0x98,
  "™": 0x99,
  š: 0x9a,
  "›": 0x9b,
  œ: 0x9c,
  ž: 0x9e,
  Ÿ: 0x9f,
};

function winAnsiByte(ch: string): number {
  const code = ch.codePointAt(0) ?? 0x3f;
  if (code >= 0x20 && code <= 0x7e) return code;
  if (code >= 0xa0 && code <= 0xff) return code;
  return WINANSI[ch] ?? 0x3f;
}

function pdfEscape(text: string): string {
  let out = "";
  for (const ch of text) {
    const byte = winAnsiByte(ch);
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) out += "\\";
    if (byte < 0x20 || byte > 0x7e) out += `\\${byte.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(byte);
  }
  return out;
}

function textWidth(text: string, size: number): number {
  return [...text].length * size * 0.5;
}

function circle(cx: number, cy: number, r: number): string {
  const k = 0.5522847498 * r;
  return [
    `${cx} ${cy + r} m`,
    `${cx + k} ${cy + r} ${cx + r} ${cy + k} ${cx + r} ${cy} c`,
    `${cx + r} ${cy - k} ${cx + k} ${cy - r} ${cx} ${cy - r} c`,
    `${cx - k} ${cy - r} ${cx - r} ${cy - k} ${cx - r} ${cy} c`,
    `${cx - r} ${cy + k} ${cx - k} ${cy + r} ${cx} ${cy + r} c`,
    "f",
  ].join("\n");
}

function drawText(text: string, x: number, y: number, size: number, bold = false): string {
  return `BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`;
}

function drawCentered(text: string, cx: number, y: number, size: number, bold = false): string {
  return drawText(text, cx - textWidth(text, size) / 2, y, size, bold);
}

function wrapText(text: string, size: number, maxWidth: number): string[] {
  const chars = [...text];
  const lines: string[] = [];
  let current = "";
  for (const ch of chars) {
    const next = current + ch;
    if (current !== "" && textWidth(next, size) > maxWidth) {
      lines.push(current);
      current = ch === " " ? "" : ch;
    } else {
      current = next;
    }
  }
  if (current !== "" || lines.length === 0) lines.push(current);
  return lines;
}

type Cell = {
  char: string;
  mask: number | null;
};

function cellsFor(text: string, table: BrailleTable): Cell[] {
  return cellsOf(text).map((char) => ({
    char,
    mask: table.byChar.get(char)?.mask ?? null,
  }));
}

function drawCell(cell: Cell, x: number, top: number, palette: Palette): string {
  const parts: string[] = [];
  const bottom = top - CELL_H;
  parts.push(paint(palette.cell));
  parts.push(`${x.toFixed(2)} ${bottom.toFixed(2)} ${CELL_W} ${CELL_H} re f`);
  parts.push(`1 w ${paint(palette.border, true)}`);
  parts.push(`${x.toFixed(2)} ${bottom.toFixed(2)} ${CELL_W} ${CELL_H} re S`);

  if (cell.mask === null) {
    parts.push(paint(palette.muted));
    parts.push(drawCentered("hors table", x + CELL_W / 2, top - 40, 7));
    parts.push(paint(palette.ink));
    parts.push(drawCentered(displayChar(cell.char), x + CELL_W / 2, top - 58, 11, true));
    return parts.join("\n");
  }

  const gridLeft = x + 14;
  const gridTop = top - 12;
  const colGap = 12;
  const rowGap = 11;
  for (let i = 0; i < DOT_GRID.length; i += 1) {
    const dot = DOT_GRID[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = gridLeft + col * colGap;
    const cy = gridTop - row * rowGap;
    if (hasDot(cell.mask, dot)) {
      parts.push(paint(palette.accent));
      parts.push(circle(cx, cy, 3.1));
    } else {
      parts.push(paint(palette.dot));
      parts.push(circle(cx, cy, 2.2));
    }
  }

  const sign = cell.char === " " ? "espace" : displayChar(cell.char);
  parts.push(paint(palette.ink));
  parts.push(drawCentered(sign, x + CELL_W / 2, bottom + 22, 11, true));
  parts.push(paint(palette.muted));
  parts.push(drawCentered(pointsCode(cell.mask), x + CELL_W / 2, bottom + 8, 8));
  return parts.join("\n");
}

function pageStream(
  text: string,
  cells: Cell[],
  start: number,
  end: number,
  first: boolean,
  palette: Palette,
): string {
  const parts: string[] = [
    paint(palette.page),
    `0 0 ${PAGE_W} ${PAGE_H} re f`,
    paint(palette.ink),
  ];
  let y = PAGE_H - MARGIN;
  if (first) {
    const lines = wrapText(text, 16, PAGE_W - MARGIN * 2);
    for (const line of lines) {
      parts.push(drawText(line, MARGIN, y - 16, 16, true));
      y -= 22;
    }
    y -= 18;
  }
  const rowH = CELL_H + CELL_GAP;
  for (let i = start; i < end; i += 1) {
    const col = (i - start) % COLS;
    if (col === 0 && i > start) y -= rowH;
    const x = MARGIN + col * (CELL_W + CELL_GAP);
    parts.push(drawCell(cells[i], x, y, palette));
  }
  return parts.join("\n");
}

function assemblePdf(streams: string[]): Blob {
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = streams.map((_, index) => `${3 + index * 2} 0 R`).join(" ");
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${streams.length} >>`);
  const font1 = 3 + streams.length * 2;
  const font2 = font1 + 1;
  streams.forEach((stream, index) => {
    const pageId = 3 + index * 2;
    const contentId = pageId + 1;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> >>`,
    );
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  );

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([pdf], { type: "application/pdf" });
}

/** PDF A4 : le texte en haut, puis chaque cellule avec le signe et le code. */
function trainingPdf(text: string, table: BrailleTable, theme: PdfTheme): Blob {
  const palette = PALETTES[theme];
  const cells = cellsFor(text, table);
  const lines = wrapText(text, 16, PAGE_W - MARGIN * 2);
  const headerH = lines.length * 22 + 18;
  const firstCapacity = Math.max(
    COLS,
    Math.floor((PAGE_H - MARGIN * 2 - headerH) / (CELL_H + CELL_GAP)) * COLS,
  );
  const laterCapacity = Math.max(
    COLS,
    Math.floor((PAGE_H - MARGIN * 2) / (CELL_H + CELL_GAP)) * COLS,
  );
  const streams: string[] = [];
  let index = 0;
  let first = true;
  while (index < cells.length || streams.length === 0) {
    const capacity = first ? firstCapacity : laterCapacity;
    const end = Math.min(cells.length, index + capacity);
    streams.push(pageStream(text, cells, index, end, first, palette));
    index = end;
    first = false;
    if (index >= cells.length) break;
  }
  return assemblePdf(streams);
}

/** PDF du texte, dans les couleurs du thème affiché. */
export function downloadPdf(stem: string, text: string, table: BrailleTable): void {
  const theme: PdfTheme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  downloadBlob(`${stem}.pdf`, trainingPdf(text, table, theme));
}
