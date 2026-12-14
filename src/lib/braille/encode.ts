import type { EncodeMode } from "./types";

export const ENCODE_MODES: { id: EncodeMode; label: string }[] = [
  { id: "release", label: "Encodage quand on relâche les touches" },
  { id: "press", label: "Encodage quand on appuie les touches" },
  { id: "toggle-release", label: "Interrupteurs, encodage au dernier relâchement" },
  { id: "toggle-button", label: "Interrupteurs, encodage au bouton" },
];

export const IDLE_HINT: Record<EncodeMode, string> = {
  release: "Maintenez, puis relâchez.",
  press: "L’accord s’écrit à l’appui.",
  "toggle-release": "Relâchez la dernière touche.",
  "toggle-button": "Puis le bouton Encoder.",
};

export const PRESS_TEMPOS: { ms: number; label: string }[] = [
  { ms: 0, label: "Immédiat" },
  { ms: 100, label: "1/10 s" },
  { ms: 500, label: "1/2 s" },
  { ms: 1000, label: "1 s" },
];

/** Mode relâchement : écart fixe entre deux touches d’un même geste. */
export const RELEASE_GRACE_MS = 100;

const ENCODE_IDS = new Set<string>(ENCODE_MODES.map((mode) => mode.id));

export function isEncodeMode(value: unknown): value is EncodeMode {
  return typeof value === "string" && ENCODE_IDS.has(value);
}

export function tempoMs(value: unknown): number {
  return PRESS_TEMPOS.some((entry) => entry.ms === value) ? (value as number) : 0;
}

/** Grand écran : relâchement. Écran étroit ou tactile : interrupteurs au bouton. */
export function preferredEncode(): EncodeMode {
  if (typeof window === "undefined") return "release";
  const narrow = window.matchMedia("(max-width: 767px)").matches;
  const coarse = window.matchMedia("(pointer: coarse) and (max-width: 1024px)").matches;
  return narrow || coarse ? "toggle-button" : "release";
}
