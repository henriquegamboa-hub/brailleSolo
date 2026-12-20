import { maskFromDots } from "./dots";
import { displayChar } from "./format";
import { getTable } from "./tables";
import type { DrillItem, Given, Notice, SessionConfig, SessionState } from "./types";

export function freshSession(config: SessionConfig, items: DrillItem[]): SessionState {
  return {
    id: crypto.randomUUID(),
    config,
    items,
    index: 0,
    draftMask: 0,
    draftText: "",
    holding: false,
    answers: Array.from({ length: items.length }, () => null as Given | null),
    wrongAttempts: 0,
    corrections: 0,
    adjustMs: 0,
    adjustingSince: null,
    correctUntil: null,
    misses: [],
    missByIndex: Array.from({ length: items.length }, () => 0),
    notice: null,
    startedAt: Date.now(),
    endedAt: null,
  };
}

function atEnd(state: SessionState): boolean {
  return state.endedAt !== null || state.index >= state.items.length;
}

function graphemes(text: string): string[] {
  return [...text.normalize("NFC")];
}

/** Caractère à valider tout de suite, ou null si la saisie n'est pas encore un nouveau signe. */
function autoGrapheme(previous: string, text: string): string | null {
  const nextNorm = text.normalize("NFC");
  if (nextNorm === previous.normalize("NFC")) return null;
  const next = graphemes(nextNorm);
  if (next.length === 0) return null;
  const prev = graphemes(previous);
  if (next.length === prev.length + 1 && next.slice(0, -1).every((ch, i) => ch === prev[i])) {
    return next[next.length - 1] ?? null;
  }
  if (next.length === 1 || prev.length === 0) return next[0] ?? null;
  return next[next.length - 1] ?? null;
}

export function applyDraft(state: SessionState, text: string): SessionState {
  if (atEnd(state) || state.config.mode !== "read") return state;
  const drafted = { ...state, draftText: text, holding: false, notice: null };
  const auto = state.config.readCommit === "auto";
  if (!auto) return drafted;
  const grapheme = autoGrapheme(state.draftText, text);
  if (grapheme == null) {
    if (text.normalize("NFC") === state.draftText.normalize("NFC")) return state;
    return drafted;
  }
  return applyCommit({ ...state, draftText: grapheme });
}

function noticeFor(
  state: SessionState,
  item: DrillItem,
  blocking: boolean,
  warn: boolean,
  reveal: boolean,
): Notice {
  return {
    nonce: (state.notice?.nonce ?? 0) + 1,
    tone: warn ? "bad" : "neutral",
    message: reveal
      ? `« ${displayChar(item.char)} » n'est pas juste.`
      : warn
        ? "Ce n'est pas juste."
        : "Ce n'est pas ça. Réessayez.",
    reveal,
    revealMask: item.mask,
    revealChar: item.char,
    blocking,
  };
}

function noteMiss(state: SessionState): number[] {
  const missByIndex = state.missByIndex.slice();
  missByIndex[state.index] = (missByIndex[state.index] ?? 0) + 1;
  return missByIndex;
}

/** L'attendu ne s'affiche qu'après deux erreurs sur le même signe. */
function shouldReveal(warn: boolean, missByIndex: readonly number[], index: number): boolean {
  return warn && (missByIndex[index] ?? 0) >= 2;
}

export function applyPreview(state: SessionState, dots: number[]): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
  if (state.config.writeCommit === "enter") {
    if (dots.length === 0 || state.notice === null) return state;
    return { ...state, holding: false, notice: null };
  }
  const draftMask = maskFromDots(dots);
  if (dots.length === 0) {
    return draftMask === state.draftMask ? state : { ...state, draftMask };
  }
  if (draftMask === state.draftMask && state.notice === null) return state;
  return { ...state, draftMask, holding: false, notice: null };
}

export function applyUnknown(state: SessionState): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
  const item = state.items[state.index];
  if (!item) return state;
  return {
    ...state,
    draftMask: 0,
    holding: false,
    notice: {
      nonce: (state.notice?.nonce ?? 0) + 1,
      tone: "bad",
      message: "Accord inconnu.",
      reveal: false,
      revealMask: item.mask,
      revealChar: item.char,
      blocking: false,
    },
  };
}

/** Valide l'accord. Un accord non vide absent de la table est refusé. En explicite, il attend Entrée. */
export function applyChord(state: SessionState, dots: number[]): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
  if (dots.length === 0) {
    if (state.config.writeCommit === "enter") return state;
    return applyCommit({ ...state, draftMask: 0 });
  }
  const mask = maskFromDots(dots);
  if (!getTable(state.config.tableId).byMask.has(mask)) return applyUnknown(state);
  const staged = { ...state, draftMask: mask, holding: false, notice: null };
  if (state.config.writeCommit === "enter") return staged;
  return applyCommit(staged);
}

/** Entrée en écriture explicite : valide l'accord déjà formé, ou celui encore tenu. */
export function applyWriteEnter(state: SessionState, dots: number[]): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
  if (state.config.writeCommit !== "enter") return applyChord(state, dots);
  const staged = dots.length > 0 ? applyChord(state, dots) : state;
  if (dots.length > 0 && staged.draftMask === 0) return staged;
  const item = staged.items[staged.index];
  if (staged.draftMask === 0 && item) {
    return {
      ...staged,
      notice: {
        nonce: (staged.notice?.nonce ?? 0) + 1,
        tone: "neutral",
        message: "Formez un accord, ou la touche espace.",
        reveal: false,
        revealMask: item.mask,
        revealChar: item.char,
        blocking: false,
      },
    };
  }
  return applyCommit(staged);
}

function closeAdjust(
  state: SessionState,
  now: number,
): Pick<SessionState, "adjustMs" | "adjustingSince" | "correctUntil"> {
  const started = state.adjustingSince;
  return {
    adjustMs: started == null ? state.adjustMs : state.adjustMs + Math.max(0, now - started),
    adjustingSince: null,
    correctUntil: null,
  };
}

export function applyCommit(state: SessionState, now = Date.now()): SessionState {
  if (atEnd(state)) return state;
  const item = state.items[state.index];
  if (!item) return state;
  const write = state.config.mode === "write";
  const givenText = write ? null : state.draftText.normalize("NFC");
  const givenMask = write ? state.draftMask : null;
  if (!write && givenText === "") {
    return {
      ...state,
      notice: {
        nonce: (state.notice?.nonce ?? 0) + 1,
        tone: "neutral",
        message: "Saisissez un caractère, ou la touche espace.",
        reveal: false,
        revealMask: item.mask,
        revealChar: item.char,
        blocking: false,
      },
    };
  }

  const correct = write ? givenMask === item.mask : givenText === item.char.normalize("NFC");

  if (!correct && state.config.behavior === "block") {
    const missByIndex = noteMiss(state);
    return {
      ...state,
      wrongAttempts: state.wrongAttempts + 1,
      misses: [...state.misses, { index: state.index, givenMask, givenText }],
      missByIndex,
      notice: noticeFor(
        state,
        item,
        true,
        state.config.warn,
        shouldReveal(state.config.warn, missByIndex, state.index),
      ),
      adjustingSince: state.adjustingSince ?? now,
    };
  }

  const missByIndex = correct ? state.missByIndex : noteMiss(state);
  const answers = state.answers.slice();
  answers[state.index] = { correct, givenMask, givenText };
  const index = state.index + 1;
  const caughtUp = state.correctUntil != null && index >= state.correctUntil;
  const endAdjust = (state.config.behavior === "block" && state.adjustingSince != null) || caughtUp;
  const finishedBlock = index >= state.items.length && state.config.behavior === "block";
  return {
    ...state,
    ...(endAdjust ? closeAdjust(state, now) : {}),
    answers,
    index,
    draftMask: 0,
    draftText: "",
    holding: false,
    missByIndex,
    notice:
      !correct && state.config.warn
        ? noticeFor(state, item, false, true, shouldReveal(true, missByIndex, state.index))
        : null,
    endedAt: finishedBlock ? now : state.endedAt,
  };
}

export function applySpace(state: SessionState): SessionState {
  if (atEnd(state)) return state;
  if (state.config.mode === "write") {
    if (state.draftMask !== 0) return state;
    return applyCommit(state);
  }
  return applyCommit({ ...state, draftText: " " });
}

export function applyBackspace(state: SessionState, now = Date.now()): SessionState {
  if (state.endedAt) return state;
  const write = state.config.mode === "write";
  const hasDraft =
    state.index < state.items.length && (write ? state.draftMask !== 0 : state.draftText !== "");
  if (hasDraft) {
    if (write) return { ...state, draftMask: 0, holding: false, notice: null };
    return { ...state, draftText: state.draftText.slice(0, -1), holding: false, notice: null };
  }
  if (state.holding) return { ...state, holding: false, notice: null };
  if (state.config.behavior !== "correct" || state.index === 0) return state;
  const index = state.index - 1;
  const answers = state.answers.slice();
  answers[index] = null;
  return {
    ...state,
    index,
    answers,
    corrections: state.corrections + 1,
    holding: false,
    draftMask: 0,
    draftText: "",
    notice: null,
    adjustingSince: state.adjustingSince ?? now,
    correctUntil: state.correctUntil ?? state.index,
  };
}

export function applyFinish(state: SessionState, now = Date.now()): SessionState {
  if (state.endedAt) return state;
  return { ...state, ...closeAdjust(state, now), endedAt: now };
}

export type SessionStats = {
  elapsedMs: number;
  characters: number;
  cpm: number;
  accuracy: number;
  wrongAttempts: number;
  corrections: number;
  remainingErrors: number;
  correctCount: number;
  adjustMs: number;
};

export function summarize(state: SessionState, now = Date.now()): SessionStats {
  const ended = state.endedAt ?? now;
  const elapsedMs = Math.max(0, ended - state.startedAt);
  const pending = state.adjustingSince == null ? 0 : Math.max(0, ended - state.adjustingSince);
  const adjustMs = state.adjustMs + pending;
  const characters = state.items.length;
  const minutes = elapsedMs / 60_000;
  const correctCount = state.answers.reduce((n, answer) => n + (answer?.correct ? 1 : 0), 0);
  const remainingErrors = characters - correctCount;
  const cpm = minutes > 0 ? characters / minutes : 0;
  const accuracy =
    state.config.behavior === "block"
      ? characters === 0
        ? 0
        : characters / (characters + state.wrongAttempts)
      : characters === 0
        ? 0
        : correctCount / characters;
  return {
    elapsedMs,
    characters,
    cpm,
    accuracy,
    wrongAttempts: state.wrongAttempts,
    corrections: state.corrections,
    remainingErrors,
    correctCount,
    adjustMs,
  };
}
