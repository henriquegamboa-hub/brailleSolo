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
    misses: [],
    notice: null,
    startedAt: Date.now(),
    endedAt: null,
  };
}

function atEnd(state: SessionState): boolean {
  return state.endedAt !== null || state.index >= state.items.length;
}

export function applyDraft(state: SessionState, text: string): SessionState {
  if (atEnd(state) || state.config.mode !== "read") return state;
  return { ...state, draftText: text, holding: false, notice: null };
}

function noticeFor(state: SessionState, item: DrillItem, blocking: boolean, reveal: boolean): Notice {
  return {
    nonce: (state.notice?.nonce ?? 0) + 1,
    tone: reveal ? "bad" : "neutral",
    message: reveal
      ? `« ${displayChar(item.char)} » n'est pas juste.`
      : "Ce n'est pas ça. Réessayez.",
    reveal,
    revealMask: item.mask,
    revealChar: item.char,
    blocking,
  };
}

export function applyPreview(state: SessionState, dots: number[]): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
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

/** Valide l'accord. Un accord non vide absent de la table est refusé. */
export function applyChord(state: SessionState, dots: number[]): SessionState {
  if (atEnd(state) || state.config.mode !== "write") return state;
  if (dots.length === 0) return applyCommit({ ...state, draftMask: 0 });
  const mask = maskFromDots(dots);
  if (!getTable(state.config.tableId).byMask.has(mask)) return applyUnknown(state);
  return applyCommit({ ...state, draftMask: mask });
}

export function applyCommit(state: SessionState): SessionState {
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
    return {
      ...state,
      wrongAttempts: state.wrongAttempts + 1,
      misses: [...state.misses, { index: state.index, givenMask, givenText }],
      notice: noticeFor(state, item, true, state.config.warn),
    };
  }

  const answers = state.answers.slice();
  answers[state.index] = { correct, givenMask, givenText };
  const index = state.index + 1;
  const finishedBlock = index >= state.items.length && state.config.behavior === "block";
  return {
    ...state,
    answers,
    index,
    draftMask: 0,
    draftText: "",
    holding: false,
    notice: !correct && state.config.warn ? noticeFor(state, item, false, true) : null,
    endedAt: finishedBlock ? Date.now() : state.endedAt,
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

export function applyBackspace(state: SessionState): SessionState {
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
  const prev = state.answers[index];
  const answers = state.answers.slice();
  answers[index] = null;
  return {
    ...state,
    index,
    answers,
    corrections: state.corrections + 1,
    holding: true,
    draftMask: write ? (prev?.givenMask ?? 0) : 0,
    draftText: write ? "" : (prev?.givenText ?? ""),
    notice: null,
  };
}

export function applyFinish(state: SessionState): SessionState {
  if (state.endedAt) return state;
  return { ...state, endedAt: Date.now() };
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
};

export function summarize(state: SessionState, now = Date.now()): SessionStats {
  const ended = state.endedAt ?? now;
  const elapsedMs = Math.max(0, ended - state.startedAt);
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
  };
}
