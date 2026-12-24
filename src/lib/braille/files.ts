import { pointsCode } from "./dots";
import { cellsOf } from "./format";
import type { BrailleTable } from "./types";

/**
 * Une cellule par jeton, séparés par une espace.
 * Cellule vide : 0. Hors table : ?. Le fichier .dot se termine par un saut de ligne.
 */
export function brailleCodes(text: string, table: BrailleTable): string {
  const tokens = cellsOf(text).map((ch) => {
    const entry = table.byChar.get(ch);
    if (!entry) return "?";
    return entry.mask === 0 ? "0" : pointsCode(entry.mask);
  });
  return `${tokens.join(" ")}\n`;
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Date et heure locales, au format DOS attendu par le zip. */
function dosStamp(now = new Date()): { time: number; date: number } {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  return { time, date };
}

/** Archive non compressée : un seul téléchargement, lisible partout. */
function zipStore(files: { name: string; content: string }[]): Blob {
  const encoder = new TextEncoder();
  const stamp = dosStamp();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, stamp.time, true);
    localView.setUint16(12, stamp.date, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    locals.push(local);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(12, stamp.time, true);
    centralView.setUint16(14, stamp.date, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const packed = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  for (const part of [...locals, ...centrals, end]) {
    packed.set(part, cursor);
    cursor += part.length;
  }
  return new Blob([packed], { type: "application/zip" });
}

/** Archive ${stem}.zip : le texte UTF-8 terminé par un saut de ligne, et les codes .dot. */
export function downloadZip(stem: string, text: string, table: BrailleTable): void {
  downloadBlob(
    `${stem}.zip`,
    zipStore([
      { name: `${stem}.txt`, content: `${text}\n` },
      { name: `${stem}.dot`, content: brailleCodes(text, table) },
    ]),
  );
}

export function fileActionTitles(stem: string): { saveTitle: string; exportTitle: string } {
  return {
    saveTitle: `Enregistre ${stem}.zip : ${stem}.txt en UTF-8 et ${stem}.dot, les codes des cellules.`,
    exportTitle: `Exporte ${stem}.pdf : le texte, puis les cellules avec le signe et le code.`,
  };
}
