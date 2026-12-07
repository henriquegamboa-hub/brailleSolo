import type { BrailleEntry, BrailleTable, CharGroup } from "../types";

/**
 * TABLE BRAILLE — Igel (BRLTTY .ttb, 8 points).
 *
 * Lettres a–z : braille 6 points classique.
 * Majuscules A–Z : même combinaison + point 7.
 * Accents, chiffres et signes : motifs propres à cette table
 * (pas un simple « + point 8 » sur la lettre).
 *
 * L'espace n'est pas dans le .ttb : cellule vide, comme en braille.
 * Pour étendre : une ligne dans EXTRA.
 * Un caractère = une cellule. Le module refuse les doublons.
 */

const LOWER: Record<string, string> = {
  a: "1",
  b: "12",
  c: "14",
  d: "145",
  e: "15",
  f: "124",
  g: "1245",
  h: "125",
  i: "24",
  j: "245",
  k: "13",
  l: "123",
  m: "134",
  n: "1345",
  o: "135",
  p: "1234",
  q: "12345",
  r: "1235",
  s: "234",
  t: "2345",
  u: "136",
  v: "1236",
  w: "2456",
  x: "1346",
  y: "13456",
  z: "1356",
};

/** [caractère, points, famille] — points dans l'ordre, ex. "12356". */
const EXTRA: ReadonlyArray<readonly [string, string, CharGroup]> = [
  [" ", "", "space"],

  ["é", "1234568", "accent"],
  ["è", "23468", "accent"],
  ["ë", "12468", "accent"],
  ["ê", "12678", "accent"],
  ["à", "123568", "accent"],
  ["â", "1678", "accent"],
  ["ù", "234568", "accent"],
  ["û", "15678", "accent"],
  ["ô", "145678", "accent"],
  ["î", "14678", "accent"],
  ["ï", "124568", "accent"],
  ["ç", "1234678", "accent"],
  ["ä", "3458", "accent"],
  ["ö", "2468", "accent"],
  ["ü", "12568", "accent"],
  ["ß", "34568", "accent"],
  ["É", "1234567", "accent"],
  ["È", "3578", "accent"],
  ["Ç", "123467", "accent"],
  ["Ä", "567", "accent"],
  ["Ö", "358", "accent"],
  ["Ü", "2368", "accent"],
  ["Ë", "124678", "accent"],

  ["0", "346", "digit"],
  ["1", "16", "digit"],
  ["2", "126", "digit"],
  ["3", "146", "digit"],
  ["4", "1456", "digit"],
  ["5", "156", "digit"],
  ["6", "1246", "digit"],
  ["7", "12456", "digit"],
  ["8", "1256", "digit"],
  ["9", "246", "digit"],

  [".", "3", "punct"],
  [",", "2", "punct"],
  [";", "23", "punct"],
  [":", "25", "punct"],
  ["?", "26", "punct"],
  ["!", "5", "punct"],
  ['"', "4", "punct"],
  ["'", "6", "punct"],
  ["(", "236", "punct"],
  [")", "356", "punct"],
  ["-", "36", "punct"],
  ["/", "256", "punct"],

  ["[", "123567", "symbol"],
  ["]", "234567", "symbol"],
  ["{", "12356", "symbol"],
  ["}", "23456", "symbol"],
  ["€", "457", "symbol"],
  ["#", "3456", "symbol"],
  ["@", "3457", "symbol"],
  ["$", "46", "symbol"],
  ["&", "12346", "symbol"],
  ["\\", "347", "symbol"],
  ["_", "4567", "symbol"],
  ["|", "34", "symbol"],
  ["¦", "158", "symbol"],
  ["•", "4568", "symbol"],
  ["*", "35", "symbol"],
  ["+", "235", "symbol"],
  ["=", "2356", "symbol"],
  ["%", "123456", "symbol"],
  ["<", "56", "symbol"],
  [">", "45", "symbol"],
  ["^", "23467", "symbol"],
];

function maskOf(spec: string, char: string): number {
  let mask = 0;
  for (const c of spec) {
    const d = c.charCodeAt(0) - 48;
    if (d < 1 || d > 8) throw new Error(`Points invalides « ${spec} » pour ${JSON.stringify(char)}`);
    mask |= 1 << (d - 1);
  }
  return mask;
}

function buildEntries(): BrailleEntry[] {
  const entries: BrailleEntry[] = [];
  for (const [char, spec] of Object.entries(LOWER)) {
    entries.push({ char, mask: maskOf(spec, char), group: "lower" });
    const upper = char.toUpperCase();
    entries.push({ char: upper, mask: maskOf(spec + "7", upper), group: "upper" });
  }
  for (const [char, spec, group] of EXTRA) {
    entries.push({ char, mask: maskOf(spec, char), group });
  }
  return entries;
}

function freeze(entries: BrailleEntry[]): BrailleTable {
  const byChar = new Map<string, BrailleEntry>();
  const byMask = new Map<number, BrailleEntry>();
  for (const entry of entries) {
    const prevChar = byChar.get(entry.char);
    if (prevChar) {
      throw new Error(`Caractère en double dans Igel : ${JSON.stringify(entry.char)}`);
    }
    const prevMask = byMask.get(entry.mask);
    if (prevMask) {
      throw new Error(
        `Points en double : ${JSON.stringify(entry.char)} et ${JSON.stringify(prevMask.char)} (masque ${entry.mask})`,
      );
    }
    byChar.set(entry.char, entry);
    byMask.set(entry.mask, entry);
  }
  return {
    id: "igel",
    name: "Igel",
    description: "Table Igel : lettres, accents, chiffres, ponctuation et signes, une cellule par caractère.",
    entries,
    byChar,
    byMask,
  };
}

export const igel: BrailleTable = freeze(buildEntries());
