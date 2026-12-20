import { useEffect } from "react";
import { pointList } from "./dots";
import type { ContentKind, PracticeMode } from "./types";

/**
 * Sortie vocale du navigateur (Web Speech), en français.
 * Si l'API manque ou refuse de parler, rien ne se passe.
 * Chaque annonce coupe celle qui est en cours.
 */

const SIGN_NAMES: Record<string, string> = {
  " ": "espace",
  ".": "point",
  ",": "virgule",
  ";": "point-virgule",
  ":": "deux-points",
  "?": "point d'interrogation",
  "!": "point d'exclamation",
  '"': "guillemet",
  "'": "apostrophe",
  "(": "parenthèse ouvrante",
  ")": "parenthèse fermante",
  "-": "tiret",
  "/": "barre oblique",
  "[": "crochet ouvrant",
  "]": "crochet fermant",
  "{": "accolade ouvrante",
  "}": "accolade fermante",
  "€": "euro",
  "#": "dièse",
  "@": "arobase",
  $: "dollar",
  "&": "esperluette",
  "\\": "barre oblique inversée",
  _: "tiret bas",
  "|": "barre verticale",
  "¦": "barre brisée",
  "•": "puce",
  "*": "astérisque",
  "+": "plus",
  "=": "égal",
  "%": "pour cent",
  "<": "inférieur",
  ">": "supérieur",
  "^": "circonflexe",
};

const DOT_WORD = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit"];

function isLetter(ch: string): boolean {
  return ch.toLowerCase() !== ch.toUpperCase();
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function hasWordChar(chars: readonly string[]): boolean {
  return chars.some((ch) => isLetter(ch) || isDigit(ch));
}

/** L'apostrophe et le tiret restent dans le mot. Le reste ferme le mot. */
function closesWord(ch: string): boolean {
  if (isLetter(ch) || isDigit(ch)) return false;
  return ch !== "'" && ch !== "’" && ch !== "-";
}

/** Femmes, du français de France vers les autres voix françaises naturelles (comme dans vis-a-vis). */
const FEMALE_FRENCH_NAMES = [
  "google français",
  "google francais",
  "amélie",
  "amelie",
  "audrey",
  "aurélie",
  "aurelie",
  "hortense",
  "julie",
  "denise",
  "virginie",
  "céline",
  "celine",
];

function voiceLang(lang: string): string {
  return lang.toLowerCase().replaceAll("_", "-");
}

function isFrench(voice: { lang: string }): boolean {
  return voiceLang(voice.lang).startsWith("fr");
}

/** Préfère une voix de femme (comme dans vis-a-vis). Ne prend pas la première voix fr-FR, souvent Eddy ou Thomas. */
export function chooseFrenchVoice<T extends { name: string; lang: string; default?: boolean }>(
  voices: readonly T[],
): T | null {
  const french = voices.filter(isFrench);
  for (const hint of FEMALE_FRENCH_NAMES) {
    const matches = french.filter((voice) => voice.name.toLowerCase().includes(hint));
    const france = matches.find((voice) => voiceLang(voice.lang) === "fr-fr");
    if (france) return france;
    if (matches[0]) return matches[0];
  }
  return french[0] ?? null;
}

function rankedFrenchVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const french = voices.filter(isFrench);
  const preferred = chooseFrenchVoice(french);
  if (!preferred) return french;
  return [preferred, ...french.filter((voice) => voice !== preferred)];
}

/** Nom clair d'un signe isolé. Les minuscules et les chiffres restent tels quels. */
export function spokenChar(ch: string): string {
  const named = SIGN_NAMES[ch];
  if (named) return named;
  if (isLetter(ch) && ch !== ch.toLowerCase()) return `${ch} majuscule`;
  return ch;
}

function spokenLetters(run: string): string {
  const letters = [...run].filter((ch) => isLetter(ch));
  const uppers = letters.filter((ch) => ch !== ch.toLowerCase());
  if (uppers.length === 0) return run;
  if (letters.length === 1) return `${letters[0]} majuscule`;
  if (uppers.length === letters.length) return letters.map((ch) => `${ch} majuscule`).join(", ");
  const first = letters[0];
  if (uppers.length === 1 && first && first !== first.toLowerCase()) {
    return `${run}, ${first} majuscule`;
  }
  return [...run]
    .map((ch) => (isLetter(ch) && ch !== ch.toLowerCase() ? `${ch} majuscule` : ch))
    .join(", ");
}

/** Mot lu à voix haute. La ponctuation et les symboles sont nommés. */
export function spokenWord(chars: readonly string[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    if (!ch) break;
    if (isLetter(ch)) {
      let run = "";
      while (i < chars.length) {
        const cur = chars[i];
        if (!cur) break;
        if (isLetter(cur)) {
          run += cur;
          i += 1;
          continue;
        }
        const next = chars[i + 1];
        if ((cur === "'" || cur === "’") && next && isLetter(next)) {
          run += cur;
          i += 1;
          continue;
        }
        break;
      }
      parts.push(spokenLetters(run));
      continue;
    }
    if (ch >= "0" && ch <= "9") {
      let num = "";
      while (i < chars.length && chars[i]! >= "0" && chars[i]! <= "9") {
        num += chars[i];
        i += 1;
      }
      parts.push(num);
      continue;
    }
    parts.push(spokenChar(ch));
    i += 1;
  }
  return parts.join(", ");
}

/** Points d'une cellule, en toutes lettres pour éviter « quinze » au lieu de « un et cinq ». */
export function spokenDots(mask: number): string {
  if (!Number.isInteger(mask) || mask < 0 || mask > 0xff) return "hors table";
  const words = pointList(mask).map((dot) => DOT_WORD[dot] ?? String(dot));
  if (words.length === 0) return "aucun point";
  if (words.length === 1) return `point ${words[0]}`;
  const last = words[words.length - 1];
  return `points ${words.slice(0, -1).join(", ")} et ${last}`;
}

export function spokenCells(masks: readonly number[]): string {
  return masks.map((mask) => spokenDots(mask)).join(", puis ");
}

/** Mot qui contient `index`. L'espace est un mot à lui seul. */
function tokenSpan(chars: readonly string[], index: number): { start: number; end: number } | null {
  if (index < 0 || index >= chars.length) return null;
  if (chars[index] === " ") return { start: index, end: index + 1 };
  let start = index;
  while (start > 0 && chars[start - 1] !== " ") start -= 1;
  let end = index + 1;
  while (end < chars.length && chars[end] !== " ") end += 1;
  return { start, end };
}

/** Mot juste avant un espace ou une ponctuation finale. Vide s'il n'y a pas de mot. */
function wordBefore(chars: readonly string[], boundary: number): string[] {
  let start = boundary - 1;
  while (start >= 0 && chars[start] !== " ") start -= 1;
  const word = chars.slice(start + 1, boundary);
  while (word.length > 0 && word[0] && closesWord(word[0])) word.shift();
  while (word.length > 0 && closesWord(word[word.length - 1]!)) word.pop();
  return hasWordChar(word) ? word : [];
}

/**
 * Texte en cours de frappe.
 * Signe en cours tant que le mot n'est pas fini.
 * Espace ou ponctuation : le mot complet, puis ce signe.
 */
export function growingCue(text: string, speakSign: (ch: string) => string): string {
  const chars = [...text.normalize("NFC")];
  const last = chars[chars.length - 1];
  if (!last) return "";
  const sign = speakSign(last);
  if (!closesWord(last)) return sign;
  const word = wordBefore(chars, chars.length - 1);
  if (word.length === 0) return sign;
  return `${spokenWord(word)}. ${sign}`;
}

function textWord(items: readonly { char: string }[], start: number, end: number): string {
  return spokenWord(items.slice(start, end).map((item) => item.char));
}

/**
 * Annonce d'une session notée.
 * Écriture : le caractère, ou le mot complet.
 * Lecture : les points. En texte, le mot complet d'abord, puis les points.
 * `key` ne change pas tant qu'on reste dans le même mot.
 * À la fin d'un texte, le dernier mot est redit.
 */
export function practiceCue(
  mode: PracticeMode,
  content: ContentKind,
  items: readonly { char: string; mask: number }[],
  index: number,
): { key: string; text: string } {
  if (mode === "train" || index < 0) return { key: "", text: "" };
  const write = mode === "write";
  if (index >= items.length) {
    if (content !== "text" || items.length === 0) return { key: "", text: "" };
    const span = tokenSpan(
      items.map((item) => item.char),
      items.length - 1,
    );
    if (!span || !hasWordChar(items.slice(span.start, span.end).map((item) => item.char))) {
      return { key: "", text: "" };
    }
    return { key: `end:${span.start}`, text: textWord(items, span.start, span.end) };
  }
  if (content === "chars") {
    const item = items[index];
    if (!item) return { key: "", text: "" };
    return {
      key: `c:${index}`,
      text: write ? spokenChar(item.char) : spokenDots(item.mask),
    };
  }
  const span = tokenSpan(
    items.map((item) => item.char),
    index,
  );
  if (!span) return { key: "", text: "" };
  const word = textWord(items, span.start, span.end);
  const slice = items.slice(span.start, span.end);
  return {
    key: `w:${span.start}`,
    text: write ? word : `${word}. ${spokenCells(slice.map((item) => item.mask))}`,
  };
}

function browserSynth(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  const api = window.speechSynthesis;
  if (!api || typeof window.SpeechSynthesisUtterance !== "function") return null;
  if (typeof api.speak !== "function" || typeof api.cancel !== "function") return null;
  return api;
}

let ticket = 0;
let timer = 0;

export function cancelSpeech(): void {
  ticket += 1;
  if (typeof window === "undefined") return;
  window.clearTimeout(timer);
  const api = browserSynth();
  if (!api) return;
  try {
    api.cancel();
  } catch {
    /* repli silencieux */
  }
}

/** Coupe la parole en cours, puis dit `text`. Ne fait rien si l'API est absente. */
export function speak(text: string): void {
  const api = browserSynth();
  const cleaned = text.trim();
  if (!api || cleaned === "") return;
  const mine = ++ticket;
  window.clearTimeout(timer);
  try {
    api.cancel();
  } catch {
    return;
  }

  const speakWithVoice = (voices: SpeechSynthesisVoice[], index: number) => {
    if (mine !== ticket) return;
    try {
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.lang = "fr-FR";
      const voice = voices[index];
      if (voice) {
        try {
          utter.voice = voice;
        } catch {
          /* fr-FR sur l'énoncé suffit si cette voix est refusée. */
        }
      }
      utter.onerror = (event) => {
        if (mine !== ticket) return;
        if (event.error === "interrupted" || event.error === "canceled") return;
        if (index + 1 < voices.length) speakWithVoice(voices, index + 1);
      };
      api.resume();
      api.speak(utter);
    } catch {
      /* repli silencieux */
    }
  };

  const launch = () => {
    if (mine !== ticket) return;
    speakWithVoice(rankedFrenchVoices(api.getVoices()), 0);
  };

  if (api.getVoices().length > 0) {
    timer = window.setTimeout(launch, 50);
    return;
  }

  const onVoices = () => {
    api.removeEventListener("voiceschanged", onVoices);
    if (mine !== ticket) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(launch, 50);
  };
  api.addEventListener("voiceschanged", onVoices);
  timer = window.setTimeout(() => {
    api.removeEventListener("voiceschanged", onVoices);
    launch();
  }, 600);
}

/** Dit `text` quand `key` change. Coupe la parole si on désactive, ou au démontage. */
export function useSpokenCue(enabled: boolean, key: string, text: string): void {
  useEffect(() => {
    if (!enabled || text === "") {
      cancelSpeech();
      return;
    }
    speak(text);
    return () => cancelSpeech();
  }, [enabled, key, text]);
}
