import type { BrailleEntry } from "./types";

/** Ordre d’affichage. Les points viennent de la table choisie. */
const LETTER_ROWS: (string | null)[][] = [
  ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
  ["k", "l", "m", "n", "o", "p", "q", "r", "s", "t"],
  ["u", "v", "x", "y", "z", null, null, "w", null, null],
];

const ACCENT_ROWS: (string | null)[][] = [
  [null, null, null, null, null, "ç", "é", "à", "è", "ù"],
  ["â", "ê", "î", "ô", "û", "ë", "ï", "ü", null, null],
  ["ä", null, null, null, "ö", null, null, null, null, "ß"],
  ["Ä", null, null, null, "Ö", "Ç", "É", "Ü", "È", null],
];

const DIGIT_ROWS: (string | null)[][] = [["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]];

const SIGN_ROWS: (string | null)[][] = [
  [",", ";", ":", ".", "?", "!", "'", '"', "(", ")"],
  ["[", "]", "{", "}", "<", ">", "*", "+", "-", "/"],
  ["=", "%", "&", "@", "#", "$", "€", "\\", "_", "|"],
  ["^", "•", "¦", null, null, null, null, null, null, null],
];

/** Signes luxembourgeois absents de la table d’origine. Gardés en dernier pour les repérer. */
const LUXEMBOURG_ROWS: (string | null)[][] = [["Ë"]];

const PLACED = new Set(
  [LETTER_ROWS, ACCENT_ROWS, DIGIT_ROWS, SIGN_ROWS, LUXEMBOURG_ROWS]
    .flat(2)
    .filter((char): char is string => char !== null),
);

export type ChartSection = { label: string; rows: (string | null)[][] };

function extraRows(signs: BrailleEntry[]): (string | null)[][] {
  const rows: (string | null)[][] = [];
  for (const entry of signs) {
    const capital = entry.char.length === 1 && entry.char >= "A" && entry.char <= "Z";
    if (PLACED.has(entry.char) || capital) continue;
    const row = rows.at(-1);
    if (!row || row.length === 10) rows.push([entry.char]);
    else row.push(entry.char);
  }
  return rows;
}

/** Grille des accords présents dans la table, mêmes cases que vis-à-vis. */
export function chartFor(entries: readonly BrailleEntry[]): ChartSection[] {
  const signs = entries.filter((entry) => entry.mask !== 0 && entry.char !== " ");
  const known = new Set(signs.map((sign) => sign.char));
  const sections: ChartSection[] = [
    { label: "Lettres", rows: LETTER_ROWS },
    { label: "Accents", rows: ACCENT_ROWS },
    { label: "Chiffres", rows: DIGIT_ROWS },
    { label: "Signes", rows: SIGN_ROWS },
    { label: "Luxembourg", rows: LUXEMBOURG_ROWS },
  ];
  const visible = sections.filter((section) =>
    section.rows.some((row) => row.some((char) => char !== null && known.has(char))),
  );
  const extras = extraRows(signs);
  if (extras.length > 0) visible.push({ label: "Autres", rows: extras });
  return visible;
}
