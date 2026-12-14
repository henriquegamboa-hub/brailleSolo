import { useEffect, useRef, useState } from "react";
import { RELEASE_GRACE_MS } from "@/lib/braille/encode";
import {
  KEY_BINDINGS,
  QWERTY_LEGEND,
  layoutKeyboard,
  shownKey,
} from "@/lib/braille/keyboard";
import type { EncodeMode } from "@/lib/braille/types";

const CODE_TO_DOT: Record<string, number> = Object.fromEntries(
  KEY_BINDINGS.map((key) => [key.code, key.dot]),
);

/** Ignore une Entrée collée au relâchement, qui validerait la cellule suivante vide. */
const ENTER_GUARD_MS = 300;

export type ChordHandle = {
  /** Points affichés, puis remise à zéro. Le relâchement qui suit ne valide pas une seconde fois. */
  take(): number[];
  /** Efface l'accord en cours. Faux s'il n'y avait rien. */
  clearIfAny(): boolean;
};

type Options = {
  listen: boolean;
  mode: EncodeMode;
  tempo: number;
  known: (dots: number[]) => boolean;
  onCommit: (dots: number[]) => void;
  onUnknown: () => void;
  onPreview?: (dots: number[]) => void;
  onSpace?: () => void;
  onBackspace?: () => void;
  onClearDraft?: () => void;
  onEnter?: (dots: number[]) => void;
};

function sortedDots(source: Set<number>): number[] {
  return [...source].sort((a, b) => a - b);
}

export function useChordInput(options: Options) {
  const [previewDots, setPreviewDots] = useState<number[]>([]);
  const [unknown, setUnknown] = useState(false);
  const [keyLegend, setKeyLegend] = useState(QWERTY_LEGEND);
  const opts = useRef(options);
  opts.current = options;

  const heldRef = useRef(new Set<string>());
  const chordRef = useRef(new Set<number>());
  const togglesRef = useRef(new Set<number>());
  const graceRef = useRef(new Map<number, number>());
  const sourceDotRef = useRef(new Map<string, number>());
  const pressTimerRef = useRef<number | null>(null);
  const releaseTimerRef = useRef<number | null>(null);
  const pressCommittedRef = useRef(false);
  const skipReleaseCommitRef = useRef(false);
  const modeRef = useRef(options.mode);
  const tempoRef = useRef(options.tempo);
  const previewRef = useRef<number[]>([]);
  const unknownTimer = useRef<number | null>(null);
  const lastCommitAt = useRef(0);
  modeRef.current = options.mode;
  tempoRef.current = options.tempo;

  function clearPressTimer() {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }

  function clearReleaseTimer() {
    if (releaseTimerRef.current !== null) {
      window.clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = null;
    }
  }

  function show(dots: number[]) {
    previewRef.current = dots;
    setPreviewDots(dots);
    opts.current.onPreview?.(dots);
  }

  function paint(dots: number[]) {
    if (modeRef.current !== "toggle-button") {
      show(dots);
      return;
    }
    const merged = new Set<number>([...togglesRef.current, ...dots]);
    show([...merged].sort((a, b) => a - b));
  }

  function flashUnknown() {
    setUnknown(true);
    opts.current.onUnknown();
    if (unknownTimer.current) window.clearTimeout(unknownTimer.current);
    unknownTimer.current = window.setTimeout(() => setUnknown(false), 900);
  }

  function commitChord(dots: number[]) {
    if (dots.length === 0) return;
    lastCommitAt.current = Date.now();
    if (opts.current.known(dots)) {
      setUnknown(false);
      opts.current.onCommit(dots);
      return;
    }
    flashUnknown();
  }

  function flushStaleRelease(now: number) {
    let latest = 0;
    for (const at of graceRef.current.values()) latest = Math.max(latest, at);
    if (latest === 0 || now - latest <= RELEASE_GRACE_MS) return;
    for (const dot of graceRef.current.keys()) chordRef.current.delete(dot);
    graceRef.current.clear();
    clearReleaseTimer();
  }

  function chordAfterGroupedRelease(now: number): number[] {
    flushStaleRelease(now);
    return sortedDots(chordRef.current);
  }

  function chordStillHeld(): boolean {
    for (const id of heldRef.current) {
      if (modeRef.current === "toggle-button" && id.startsWith("ptr-")) continue;
      return true;
    }
    return false;
  }

  function dotStillHeld(dot: number): boolean {
    for (const [id, value] of sourceDotRef.current) {
      if (value === dot && heldRef.current.has(id)) return true;
    }
    return false;
  }

  function scheduleReleaseGrace() {
    clearReleaseTimer();
    if (graceRef.current.size === 0) return;
    releaseTimerRef.current = window.setTimeout(() => {
      releaseTimerRef.current = null;
      if (modeRef.current !== "release") return;
      for (const dot of graceRef.current.keys()) {
        if (!dotStillHeld(dot)) chordRef.current.delete(dot);
      }
      graceRef.current.clear();
      if (chordStillHeld()) paint(sortedDots(chordRef.current));
    }, RELEASE_GRACE_MS);
  }

  function notePartialRelease(dot: number) {
    const now = Date.now();
    flushStaleRelease(now);
    graceRef.current.set(dot, now);
    scheduleReleaseGrace();
  }

  function armPress() {
    if (tempoRef.current === 0) {
      paint(sortedDots(chordRef.current));
      return;
    }
    clearPressTimer();
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      if (modeRef.current !== "press" || pressCommittedRef.current) return;
      pressCommittedRef.current = true;
      const dots = sortedDots(chordRef.current);
      commitChord(dots);
      paint([]);
    }, tempoRef.current);
  }

  function wipeHeld() {
    clearPressTimer();
    clearReleaseTimer();
    heldRef.current.clear();
    sourceDotRef.current.clear();
    graceRef.current.clear();
    pressCommittedRef.current = false;
    skipReleaseCommitRef.current = false;
    chordRef.current.clear();
    togglesRef.current.clear();
  }

  function pressSource(id: string, dot: number) {
    if (heldRef.current.has(id)) return;
    setUnknown(false);
    heldRef.current.add(id);
    sourceDotRef.current.set(id, dot);
    const current = modeRef.current;

    if (current === "toggle-button") {
      if (togglesRef.current.has(dot)) togglesRef.current.delete(dot);
      else togglesRef.current.add(dot);
      paint([]);
      return;
    }

    if (current === "toggle-release") {
      if (togglesRef.current.has(dot)) togglesRef.current.delete(dot);
      else togglesRef.current.add(dot);
      paint(sortedDots(togglesRef.current));
      return;
    }

    if (current === "press" && tempoRef.current > 0 && pressCommittedRef.current) return;

    graceRef.current.delete(dot);
    chordRef.current.add(dot);
    paint(sortedDots(chordRef.current));
    if (current === "release") scheduleReleaseGrace();
    if (current === "press") armPress();
  }

  function releaseSource(id: string) {
    if (!heldRef.current.has(id)) return;
    const dot = sourceDotRef.current.get(id);
    heldRef.current.delete(id);
    sourceDotRef.current.delete(id);
    if (skipReleaseCommitRef.current) {
      if (!chordStillHeld()) {
        skipReleaseCommitRef.current = false;
        pressCommittedRef.current = false;
        chordRef.current.clear();
        graceRef.current.clear();
        paint([]);
      }
      return;
    }
    const current = modeRef.current;

    if (current === "toggle-button") {
      paint([]);
      return;
    }

    if (current === "toggle-release") {
      if (chordStillHeld()) {
        paint(sortedDots(togglesRef.current));
        return;
      }
      const dots = sortedDots(togglesRef.current);
      togglesRef.current.clear();
      commitChord(dots);
      paint([]);
      return;
    }

    if (current === "press") {
      if (chordStillHeld()) {
        if (!pressCommittedRef.current) paint(sortedDots(chordRef.current));
        return;
      }
      clearPressTimer();
      const dots = sortedDots(chordRef.current);
      const committed = pressCommittedRef.current;
      pressCommittedRef.current = false;
      chordRef.current.clear();
      graceRef.current.clear();
      if (!committed) commitChord(dots);
      paint([]);
      return;
    }

    if (chordStillHeld()) {
      if (dot !== undefined && !dotStillHeld(dot)) notePartialRelease(dot);
      paint(sortedDots(chordRef.current));
      return;
    }

    clearReleaseTimer();
    const list = chordAfterGroupedRelease(Date.now());
    chordRef.current.clear();
    graceRef.current.clear();
    commitChord(list);
    paint([]);
  }

  function encodeToggles() {
    const dots = sortedDots(togglesRef.current);
    if (dots.length === 0) return;
    if (!opts.current.known(dots)) {
      flashUnknown();
      return;
    }
    togglesRef.current.clear();
    setUnknown(false);
    lastCommitAt.current = Date.now();
    opts.current.onCommit(dots);
    paint([]);
  }

  function cancelGesture() {
    clearPressTimer();
    clearReleaseTimer();
    heldRef.current.clear();
    sourceDotRef.current.clear();
    graceRef.current.clear();
    pressCommittedRef.current = false;
    skipReleaseCommitRef.current = false;
    chordRef.current.clear();
    if (modeRef.current === "toggle-button") {
      paint([]);
      return;
    }
    togglesRef.current.clear();
    show([]);
  }

  function take(): number[] {
    const dots = previewRef.current.slice();
    lastCommitAt.current = Date.now();
    const pendingRelease = [...heldRef.current].some((id) => !id.startsWith("ptr-"));
    togglesRef.current.clear();
    chordRef.current.clear();
    graceRef.current.clear();
    clearPressTimer();
    clearReleaseTimer();
    pressCommittedRef.current = pendingRelease;
    skipReleaseCommitRef.current = pendingRelease;
    show([]);
    return dots;
  }

  function clearIfAny(): boolean {
    const had =
      togglesRef.current.size > 0 ||
      chordRef.current.size > 0 ||
      previewRef.current.length > 0 ||
      heldRef.current.size > 0;
    wipeHeld();
    setUnknown(false);
    if (!had) return false;
    show([]);
    return true;
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!opts.current.listen) return;
    const target = event.target;
    const typing = target instanceof Element && !!target.closest("dialog, textarea, input, select");
    if (typing) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const dot = CODE_TO_DOT[event.code];
    if (dot) {
      event.preventDefault();
      if (event.repeat || heldRef.current.has(event.code)) return;
      pressSource(event.code, dot);
      return;
    }
    if (target instanceof Element && target.closest("button")) return;
    const chording = heldRef.current.size > 0;
    if (event.code === "Enter" || event.code === "NumpadEnter") {
      event.preventDefault();
      if (chording || Date.now() - lastCommitAt.current < ENTER_GUARD_MS) return;
      const dots = previewRef.current.slice();
      togglesRef.current.clear();
      chordRef.current.clear();
      lastCommitAt.current = Date.now();
      show([]);
      opts.current.onEnter?.(dots);
      return;
    }
    if (event.code === "Space") {
      event.preventDefault();
      if (!chording) opts.current.onSpace?.();
      return;
    }
    if (event.code === "Backspace") {
      event.preventDefault();
      if (chording) return;
      if (clearIfAny()) opts.current.onClearDraft?.();
      else opts.current.onBackspace?.();
    }
  }

  function onKeyUp(event: KeyboardEvent) {
    if (!CODE_TO_DOT[event.code]) return;
    if (!heldRef.current.has(event.code)) return;
    event.preventDefault();
    releaseSource(event.code);
  }

  const api = useRef({
    take,
    clearIfAny,
    cancel: cancelGesture,
    onKeyDown,
    onKeyUp,
  });
  api.current = { take, clearIfAny, cancel: cancelGesture, onKeyDown, onKeyUp };

  useEffect(() => {
    const down = (event: KeyboardEvent) => api.current.onKeyDown(event);
    const up = (event: KeyboardEvent) => api.current.onKeyUp(event);
    const blur = () => api.current.cancel();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current);
      if (unknownTimer.current) window.clearTimeout(unknownTimer.current);
    };
  }, []);

  const prevMode = useRef(options.mode);
  useEffect(() => {
    if (prevMode.current === options.mode) return;
    prevMode.current = options.mode;
    api.current.cancel();
  }, [options.mode]);

  useEffect(() => {
    const keyboard = layoutKeyboard();
    if (!keyboard) return;
    let cancel = false;
    const read = () => {
      keyboard
        .getLayoutMap()
        .then((map) => {
          if (cancel) return;
          const next: Record<string, string> = {};
          for (const key of KEY_BINDINGS) next[key.code] = shownKey(map.get(key.code), key.label);
          setKeyLegend(next);
        })
        .catch(() => {});
    };
    read();
    const listen = typeof keyboard.addEventListener === "function";
    if (listen) keyboard.addEventListener?.("layoutchange", read);
    else window.addEventListener("focus", read);
    return () => {
      cancel = true;
      if (listen) keyboard.removeEventListener?.("layoutchange", read);
      else window.removeEventListener("focus", read);
    };
  }, []);

  return {
    previewDots,
    unknown,
    keyLegend,
    pressSource,
    releaseSource,
    encodeToggles,
    cancelGesture,
    api,
  };
}
