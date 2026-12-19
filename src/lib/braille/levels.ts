import type { LevelPass, PracticeMode, SessionConfig, TextLength } from "./types";

/** Seuil qui ouvre le niveau suivant, dans le même mode. */
export const LEVEL_PASS = 0.9;

export type LevelDef = {
  id: string;
  title: string;
  hint: string;
  content: "chars" | "text";
  chars: readonly string[];
  count: 10 | 20 | 40;
  textLength: TextLength;
};

const AJ = "abcdefghij";
const KT = "klmnopqrst";
const UZ = "uvwxyz";
const LOWER = AJ + KT + UZ;

export const LEVELS: readonly LevelDef[] = [
  {
    id: "aj",
    title: "1 · a à j",
    hint: "Dix lettres de la première rangée.",
    content: "chars",
    chars: [...AJ],
    count: 10,
    textLength: "short",
  },
  {
    id: "kt",
    title: "2 · k à t",
    hint: "Dix lettres de la deuxième rangée.",
    content: "chars",
    chars: [...KT],
    count: 10,
    textLength: "short",
  },
  {
    id: "uz",
    title: "3 · u à z",
    hint: "Les six dernières lettres, w compris.",
    content: "chars",
    chars: [...UZ],
    count: 10,
    textLength: "short",
  },
  {
    id: "lower",
    title: "4 · Alphabet",
    hint: "Les vingt-six minuscules.",
    content: "chars",
    chars: [...LOWER],
    count: 20,
    textLength: "short",
  },
  {
    id: "upper",
    title: "5 · Majuscules",
    hint: "La lettre, plus le point 7.",
    content: "chars",
    chars: [...LOWER.toUpperCase()],
    count: 20,
    textLength: "short",
  },
  {
    id: "accent",
    title: "6 · Accents",
    hint: "Lettres accentuées de la table.",
    content: "chars",
    chars: [..."éèëêàâùûôîïçäöüßÉÈÇÄÖÜË"],
    count: 20,
    textLength: "short",
  },
  {
    id: "digit",
    title: "7 · Chiffres",
    hint: "Les dix chiffres.",
    content: "chars",
    chars: [..."0123456789"],
    count: 10,
    textLength: "short",
  },
  {
    id: "punct",
    title: "8 · Ponctuation",
    hint: "Virgule, point, guillemets, tiret.",
    content: "chars",
    chars: [...".,;:?!\"'()-/"],
    count: 20,
    textLength: "short",
  },
  {
    id: "symbol",
    title: "9 · Signes",
    hint: "Signes étendus de la table.",
    content: "chars",
    chars: [..."[]{}€#@$&\\_|¦•*+=%<>^"],
    count: 20,
    textLength: "short",
  },
  {
    id: "short",
    title: "10 · Phrase courte",
    hint: "Une phrase d'environ 50 signes.",
    content: "text",
    chars: [],
    count: 10,
    textLength: "short",
  },
  {
    id: "medium",
    title: "11 · Phrase moyenne",
    hint: "Une phrase d'environ 110 signes.",
    content: "text",
    chars: [],
    count: 10,
    textLength: "medium",
  },
];

const LEVEL_IDS = new Set(LEVELS.map((level) => level.id));

export function isLevelId(value: unknown): value is string {
  return typeof value === "string" && LEVEL_IDS.has(value);
}

export function levelById(id: string): LevelDef | undefined {
  return LEVELS.find((level) => level.id === id);
}

export function isLevelPassed(
  id: string,
  mode: PracticeMode,
  passes: readonly LevelPass[],
): boolean {
  if (mode === "train") return false;
  return passes.some(
    (pass) => pass.levelId === id && pass.mode === mode && pass.accuracy >= LEVEL_PASS,
  );
}

/** Le premier niveau est ouvert. Chaque suivant attend 90 % au précédent, dans ce mode. */
export function isLevelOpen(id: string, mode: PracticeMode, passes: readonly LevelPass[]): boolean {
  const index = LEVELS.findIndex((level) => level.id === id);
  if (index < 0 || mode === "train") return false;
  if (index === 0) return true;
  const previous = LEVELS[index - 1];
  return previous ? isLevelPassed(previous.id, mode, passes) : false;
}

/** Dernier niveau encore ouvert : celui à faire, ou le dernier si tous sont réussis. */
export function currentLevelId(mode: PracticeMode, passes: readonly LevelPass[]): string {
  let open: string = LEVELS[0].id;
  for (const level of LEVELS) {
    if (!isLevelOpen(level.id, mode, passes)) break;
    open = level.id;
  }
  return open;
}

/** En parcours, le niveau proposé est le plus élevé encore ouvert dans ce mode. */
export function withHighestLevel(
  config: SessionConfig,
  passes: readonly LevelPass[],
): SessionConfig {
  if (config.track !== "levels" || config.mode === "train") return config;
  const level = levelById(currentLevelId(config.mode, passes));
  if (!level) return config;
  if (
    config.levelId === level.id &&
    config.content === level.content &&
    config.textLength === level.textLength
  ) {
    return config;
  }
  return {
    ...config,
    levelId: level.id,
    content: level.content,
    textLength: level.textLength,
  };
}

/** Le parcours impose le contenu. Le mode libre laisse la configuration telle quelle. */
export function applyLevel(config: SessionConfig): SessionConfig {
  if (config.track !== "levels" || config.mode === "train") return config;
  const level = levelById(config.levelId);
  if (!level) return config;
  return {
    ...config,
    content: level.content,
    textLength: level.textLength,
    source: "random",
  };
}
