/** Familles de signes. L'espace n'est pas une famille : il reste dans le texte. */
export type CharGroup = "lower" | "upper" | "accent" | "digit" | "punct" | "symbol" | "space";

export type PracticeMode = "write" | "read" | "train";

/** Libre : familles et source. Niveaux : parcours fermé, dans l'ordre. */
export type Track = "free" | "levels";

/** Façon de former un accord. Pas de mode simulateur : BrailleSolo n'a pas de plage. */
export type EncodeMode = "release" | "press" | "toggle-release" | "toggle-button";
export type ContentKind = "chars" | "text";
export type SourceKind = "random" | "import";
export type ErrorBehavior = "block" | "correct";
export type TextLength = "short" | "medium" | "long";
/** Lecture : points, numéros, ou les deux. */
export type ReadView = "dots" | "codes" | "both";
/** Valider dès le signe, ou avec Entrée. Vaut pour les caractères et le texte. */
export type ReadCommit = "auto" | "enter";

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
  /** Libre garde les options. Niveaux suit le parcours. */
  track: Track;
  /** Identifiant du niveau choisi. Ignoré hors parcours. */
  levelId: string;
  content: ContentKind;
  source: SourceKind;
  tableId: string;
  behavior: ErrorBehavior;
  warn: boolean;
  /** Tirage de caractères isolés. */
  groups: CharGroup[];
  /** Texte aléatoire. L'espace reste, même s'il n'est pas coché. */
  textGroups: CharGroup[];
  charCount: 10 | 20 | 40;
  textLength: TextLength;
  importText: string;
  encode: EncodeMode;
  /** Vrai dès que l'utilisateur choisit un mode. Sinon, l'écran décide. */
  encodeTouched: boolean;
  tempo: number;
  readView: ReadView;
  /** Lecture : dès le signe, ou avec Entrée. Caractères et texte. */
  readCommit: ReadCommit;
  /** Écriture : dès l'accord, ou avec Entrée. Caractères et texte. */
  writeCommit: ReadCommit;
  /** Annonces du navigateur. Écriture : signe ou mot complet. Lecture : points, et le mot en texte. */
  speech: boolean;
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
  holding: boolean;
  answers: (Given | null)[];
  wrongAttempts: number;
  corrections: number;
  /** Temps d'ajustement déjà clos, en millisecondes. */
  adjustMs: number;
  /** Début de l'intervalle en cours. Null hors ajustement. */
  adjustingSince: number | null;
  /**
   * En correction : index à rejoindre pour clore l'intervalle.
   * Null hors correction en cours.
   */
  correctUntil: number | null;
  misses: Miss[];
  /** Erreurs déjà commises sur chaque signe. Sert à révéler l'attendu après deux essais. */
  missByIndex: number[];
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
  /** Temps passé à réessayer ou à rectifier, en millisecondes. */
  adjustMs: number;
  /** Niveau du parcours, ou null en mode libre. */
  levelId: string | null;
};

/** Meilleure réussite gardée pour ouvrir le niveau suivant. */
export type LevelPass = {
  levelId: string;
  mode: "write" | "read";
  accuracy: number;
  at: string;
};
