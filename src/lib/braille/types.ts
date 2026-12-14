/** Familles utilisées pour filtrer les drills de caractères. */
export type CharGroup =
  | "lower"
  | "upper"
  | "accent"
  | "digit"
  | "punct"
  | "symbol"
  | "space";

export type PracticeMode = "write" | "read" | "train";

/** Façon de former un accord. Pas de mode simulateur : BrailleSolo n'a pas de plage. */
export type EncodeMode = "release" | "press" | "toggle-release" | "toggle-button";
export type ContentKind = "chars" | "text";
export type SourceKind = "random" | "import";
export type ErrorBehavior = "block" | "correct";
export type TextLength = "short" | "medium" | "long";
/** Lecture : points, numéros, ou les deux. */
export type ReadView = "dots" | "codes" | "both";

export type BrailleEntry = {
  char: string;
  /** Bit 0 = point 1 … bit 7 = point 8. */
  mask: number;
  group: CharGroup;
};

/**
 * Une table braille : un caractère imprimable ↔ une cellule 8 points.
 * Les caractères sur plusieurs cellules (grec, etc.) sont hors drill.
 */
export type BrailleTable = {
  id: string;
  name: string;
  description: string;
  entries: BrailleEntry[];
  byChar: Map<string, BrailleEntry>;
  byMask: Map<number, BrailleEntry>;
};

export type SessionConfig = {
  mode: PracticeMode;
  content: ContentKind;
  source: SourceKind;
  tableId: string;
  behavior: ErrorBehavior;
  warn: boolean;
  groups: CharGroup[];
  charCount: 10 | 20 | 40;
  textLength: TextLength;
  importText: string;
  encode: EncodeMode;
  /** Vrai dès que l'utilisateur choisit un mode. Sinon, l'écran décide. */
  encodeTouched: boolean;
  tempo: number;
  readView: ReadView;
};

export type DrillItem = {
  char: string;
  mask: number;
};

export type Given = {
  correct: boolean;
  givenMask: number | null;
  givenText: string | null;
};

export type Miss = {
  index: number;
  givenMask: number | null;
  givenText: string | null;
};

export type Notice = {
  nonce: number;
  tone: "bad" | "neutral";
  message: string;
  reveal: boolean;
  revealMask: number;
  revealChar: string;
  blocking: boolean;
};

export type SessionState = {
  id: string;
  config: SessionConfig;
  items: DrillItem[];
  index: number;
  draftMask: number;
  draftText: string;
  /** Vrai juste après un retour sur une cellule : un Backspace vide ne saute pas encore. */
  holding: boolean;
  answers: (Given | null)[];
  wrongAttempts: number;
  corrections: number;
  misses: Miss[];
  notice: Notice | null;
  startedAt: number;
  endedAt: number | null;
};

export type HistoryEntry = {
  id: string;
  at: string;
  mode: PracticeMode;
  content: ContentKind;
  source: SourceKind;
  tableId: string;
  tableName: string;
  behavior: ErrorBehavior;
  warn: boolean;
  elapsedMs: number;
  characters: number;
  cpm: number;
  accuracy: number;
  wrongAttempts: number;
  corrections: number;
  remainingErrors: number;
};
