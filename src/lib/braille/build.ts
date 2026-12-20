import { applyLevel, levelById } from "./levels";
import type { BrailleTable, CharGroup, DrillItem, SessionConfig } from "./types";
import { SENTENCES } from "./corpus";

export type BuildResult =
  { ok: true; items: DrillItem[]; dropped: string[] } | { ok: false; error: string };

const TEXT_TARGETS: Record<SessionConfig["textLength"], number> = {
  short: 48,
  medium: 110,
  long: 220,
};

export function normalizeText(raw: string): string {
  return raw
    .replaceAll("\u00a0", " ")
    .replaceAll("\u202f", " ")
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replace(/[ \t]*\n[ \t]*/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

export function previewImport(
  text: string,
  table: BrailleTable,
): { count: number; dropped: string[] } {
  const dropped: string[] = [];
  const seen = new Set<string>();
  let count = 0;
  for (const ch of normalizeText(text)) {
    if (table.byChar.has(ch)) count++;
    else if (!seen.has(ch)) {
      seen.add(ch);
      dropped.push(ch);
    }
  }
  return { count, dropped };
}

export function startIssue(config: SessionConfig, table: BrailleTable): string | null {
  if (config.track === "levels" && config.mode !== "train") {
    const level = levelById(config.levelId);
    if (!level) return "Choisissez un niveau.";
    if (level.content === "chars" && level.chars.every((char) => !table.byChar.has(char))) {
      return "Ce niveau n'a aucun signe dans la table.";
    }
    return null;
  }
  if (config.source === "import") {
    if (!normalizeText(config.importText)) return "Collez un texte pour commencer.";
    if (previewImport(config.importText, table).count === 0) {
      return "Aucun caractère de ce texte n'est dans la table.";
    }
    return null;
  }
  if (
    config.content === "chars" &&
    !table.entries.some((entry) => config.groups.includes(entry.group))
  ) {
    return "Choisissez au moins une famille de caractères.";
  }
  if (config.content === "text") {
    if (config.textGroups.length === 0) return "Choisissez au moins une famille de caractères.";
    if (!SENTENCES.some((sentence) => sentenceFits(sentence, table, config.textGroups))) {
      return "Aucune phrase ne correspond aux familles choisies.";
    }
  }
  return null;
}

/** Une phrase du corpus ne garde que les familles cochées. L'espace reste. */
function sentenceFits(
  sentence: string,
  table: BrailleTable,
  groups: readonly CharGroup[] | null,
): boolean {
  let count = 0;
  for (const ch of sentence) {
    const entry = table.byChar.get(ch);
    if (!entry) return false;
    if (groups && entry.group !== "space" && !groups.includes(entry.group)) return false;
    count++;
  }
  return count > 0;
}

function shuffle<T>(list: readonly T[]): T[] {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = a;
  }
  return copy;
}

function sampleChars(pool: { char: string; mask: number }[], n: number): DrillItem[] {
  const out: DrillItem[] = [];
  let bag: { char: string; mask: number }[] = [];
  let guard = 0;
  while (out.length < n && guard < n * 30) {
    guard++;
    if (bag.length === 0) bag = shuffle(pool);
    const next = bag.pop();
    if (!next) break;
    const prev = out[out.length - 1];
    if (prev && prev.char === next.char && pool.length > 1 && bag.length > 0) {
      bag.unshift(next);
      continue;
    }
    out.push({ char: next.char, mask: next.mask });
  }
  return out;
}

function pickCorpus(
  target: number,
  table: BrailleTable,
  groups: readonly CharGroup[] | null,
): string {
  const usable = SENTENCES.filter((sentence) => sentenceFits(sentence, table, groups));
  if (usable.length === 0) return "";
  const bag = shuffle(usable);
  let text = "";
  for (let i = 0; i < bag.length * 4 && text.length < target; i++) {
    const sentence = bag[i % bag.length]!;
    text = text ? `${text} ${sentence}` : sentence;
  }
  if (text.length > target + 40) {
    const cut = text.lastIndexOf(" ", target + 24);
    if (cut > 24) text = text.slice(0, cut);
  }
  return text;
}

function itemsFromChars(chars: readonly string[], count: number, table: BrailleTable): BuildResult {
  const pool = chars.flatMap((char) => {
    const entry = table.byChar.get(char);
    return entry ? [entry] : [];
  });
  if (pool.length === 0) return { ok: false, error: "Ce niveau n'a aucun signe dans la table." };
  return { ok: true, items: sampleChars(pool, count), dropped: [] };
}

function itemsFromText(
  length: SessionConfig["textLength"],
  table: BrailleTable,
  groups: readonly CharGroup[] | null,
): BuildResult {
  const text = pickCorpus(TEXT_TARGETS[length], table, groups);
  if (!text) return { ok: false, error: "Aucune phrase compatible avec cette table." };
  const items: DrillItem[] = [];
  for (const ch of text) {
    const entry = table.byChar.get(ch);
    if (entry) items.push({ char: entry.char, mask: entry.mask });
  }
  if (items.length === 0) return { ok: false, error: "La phrase générée est vide." };
  return { ok: true, items, dropped: [] };
}

export function drillSignature(items: readonly { char: string }[]): string {
  return items.map((item) => item.char).join("");
}

/**
 * Même tirage que `buildDrill`.
 * En aléatoire libre, répète le tirage pour éviter `avoid`, la suite qui vient d'être quittée.
 */
export function buildFreshDrill(
  config: SessionConfig,
  table: BrailleTable,
  avoid: string | null,
): BuildResult {
  let built = buildDrill(config, table);
  const redraw =
    avoid !== null &&
    config.track !== "levels" &&
    config.mode !== "train" &&
    config.source === "random";
  if (!redraw) return built;
  for (
    let attempt = 0;
    attempt < 12 && built.ok && drillSignature(built.items) === avoid;
    attempt++
  ) {
    built = buildDrill(config, table);
  }
  return built;
}

export function buildDrill(config: SessionConfig, table: BrailleTable): BuildResult {
  if (config.track === "levels" && config.mode !== "train") {
    const level = levelById(applyLevel(config).levelId);
    if (!level) return { ok: false, error: "Choisissez un niveau." };
    if (level.content === "chars") return itemsFromChars(level.chars, level.count, table);
    return itemsFromText(level.textLength, table, null);
  }
  if (config.source === "import") {
    const text = normalizeText(config.importText);
    if (!text) return { ok: false, error: "Collez un texte pour commencer." };
    const dropped: string[] = [];
    const seen = new Set<string>();
    const items: DrillItem[] = [];
    for (const ch of text) {
      const entry = table.byChar.get(ch);
      if (!entry) {
        if (!seen.has(ch)) {
          seen.add(ch);
          dropped.push(ch);
        }
        continue;
      }
      items.push({ char: entry.char, mask: entry.mask });
    }
    if (items.length === 0)
      return { ok: false, error: "Aucun caractère de ce texte n'est dans la table." };
    return { ok: true, items, dropped };
  }

  if (config.content === "chars") {
    const pool = table.entries.filter((entry) => config.groups.includes(entry.group));
    if (pool.length === 0)
      return { ok: false, error: "Choisissez au moins une famille de caractères." };
    return { ok: true, items: sampleChars(pool, config.charCount), dropped: [] };
  }

  return itemsFromText(config.textLength, table, config.textGroups);
}
