/**
 * Touches physiques, rangée d'appui, comme une machine Perkins.
 *   KeyA KeyS KeyD KeyF KeyJ KeyK KeyL Semicolon → points 7 3 2 1 4 5 6 8
 *
 * On lit `event.code` (position physique), pas le caractère gravé.
 * L'étiquette vient de `navigator.keyboard.getLayoutMap` quand l'API existe.
 * Sinon, `event.key` la révèle dès qu'une touche braille est utilisée,
 * et `localStorage` la garde pour la visite suivante.
 * Tant qu'aucune disposition n'est connue : QWERTY, A S D F J K L ;
 */
export type KeyBinding = {
  /** `KeyboardEvent.code` de la touche physique. */
  code: string;
  /** Repli QWERTY, tant que la disposition réelle est inconnue. */
  label: string;
  dot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
};

export const KEY_BINDINGS: readonly KeyBinding[] = [
  { code: "KeyA", label: "A", dot: 7 },
  { code: "KeyS", label: "S", dot: 3 },
  { code: "KeyD", label: "D", dot: 2 },
  { code: "KeyF", label: "F", dot: 1 },
  { code: "KeyJ", label: "J", dot: 4 },
  { code: "KeyK", label: "K", dot: 5 },
  { code: "KeyL", label: "L", dot: 6 },
  { code: "Semicolon", label: ";", dot: 8 },
];

const BY_CODE = new Map<string, KeyBinding>(KEY_BINDINGS.map((b) => [b.code, b]));

export const QWERTY_LEGEND: Record<string, string> = Object.fromEntries(
  KEY_BINDINGS.map((key) => [key.code, key.label]),
);

export function shownKey(raw: string | undefined, fallback: string): string {
  if (!raw || raw === "Dead" || [...raw].length !== 1) return fallback;
  return raw >= "a" && raw <= "z" ? raw.toUpperCase() : raw;
}

export function chordKeyLine(legend: Record<string, string>): string {
  const labels = KEY_BINDINGS.map((key) => `« ${legend[key.code] ?? key.label} »`);
  const row = `${labels.slice(0, 4).join(" ")} et ${labels.slice(4).join(" ")}`;
  return `${row} sont les points 7 3 2 1 4 5 6 8.`;
}

type LayoutMap = { get(code: string): string | undefined };
type LayoutKeyboard = {
  getLayoutMap(): Promise<LayoutMap>;
  addEventListener?(type: "layoutchange", listener: () => void): void;
  removeEventListener?(type: "layoutchange", listener: () => void): void;
};

export function layoutKeyboard(): LayoutKeyboard | null {
  if (typeof navigator === "undefined") return null;
  const keyboard = (navigator as Navigator & { keyboard?: Partial<LayoutKeyboard> }).keyboard;
  if (!keyboard || typeof keyboard.getLayoutMap !== "function") return null;
  return keyboard as LayoutKeyboard;
}

const LEGEND_KEY = "braillesolo.legend.v1";

let memory: Record<string, string> | null = null;
let mapReady = false;
let mapBroken = false;
const listeners = new Set<() => void>();

type LegendSource = {
  code: string;
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing?: boolean;
  getModifierState?: (name: string) => boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function sameKeyLegend(a: Record<string, string>, b: Record<string, string>): boolean {
  return KEY_BINDINGS.every((key) => (a[key.code] ?? key.label) === (b[key.code] ?? key.label));
}

/** Une étiquette affichable, ou chaîne vide si la frappe n'en donne pas. */
function usableLabel(raw: string | undefined): string {
  const label = shownKey(raw, "");
  if (!label || label.charCodeAt(0) < 32 || /\s/u.test(label)) return "";
  return label;
}

function readStoredLegend(): Record<string, string> {
  const legend: Record<string, string> = { ...QWERTY_LEGEND };
  if (typeof localStorage === "undefined") return legend;
  try {
    const raw = localStorage.getItem(LEGEND_KEY);
    if (!raw) return legend;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return legend;
    for (const key of KEY_BINDINGS) {
      const value = data[key.code];
      if (typeof value !== "string") continue;
      const label = usableLabel(value);
      if (label) legend[key.code] = label;
    }
  } catch {
    /* donnée illisible */
  }
  return legend;
}

function writeStoredLegend(legend: Record<string, string>): void {
  if (typeof localStorage === "undefined") return;
  try {
    const data: Record<string, string> = {};
    for (const key of KEY_BINDINGS) data[key.code] = legend[key.code] ?? key.label;
    localStorage.setItem(LEGEND_KEY, JSON.stringify(data));
  } catch {
    /* quota ou mode privé */
  }
}

function layoutMapAvailable(): boolean {
  if (mapReady) return true;
  if (mapBroken) return false;
  return layoutKeyboard() !== null;
}

/** Instantané serveur : le repli, sans lire le stockage du visiteur. */
export function serverKeyLegend(): Record<string, string> {
  return QWERTY_LEGEND;
}

/**
 * Légende à afficher. Avec getLayoutMap, on part du repli : la carte
 * l'écrase dès qu'elle répond. Sans l'API, on reprend la légende gardée.
 */
export function loadKeyLegend(): Record<string, string> {
  if (!memory) {
    const stored = layoutKeyboard() ? QWERTY_LEGEND : readStoredLegend();
    memory = sameKeyLegend(stored, QWERTY_LEGEND) ? QWERTY_LEGEND : stored;
  }
  return memory;
}

export function subscribeKeyLegend(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publishKeyLegend(next: Record<string, string>): void {
  const snapshot = sameKeyLegend(next, QWERTY_LEGEND) ? QWERTY_LEGEND : { ...next };
  if (memory === snapshot || (memory !== null && sameKeyLegend(memory, snapshot))) return;
  memory = snapshot;
  writeStoredLegend(memory);
  for (const listener of [...listeners]) listener();
}

export function legendFromLayoutMap(map: {
  get(code: string): string | undefined;
}): Record<string, string> {
  const next: Record<string, string> = {};
  for (const key of KEY_BINDINGS) next[key.code] = shownKey(map.get(key.code), key.label);
  return next;
}

/** Sans getLayoutMap : retient le caractère produit par une touche braille. */
export function noteLegendFromEvent(event: LegendSource): void {
  if (layoutMapAvailable()) return;
  if (event.isComposing) return;
  if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.getModifierState?.("AltGraph")) return;
  if (!BY_CODE.has(event.code)) return;
  const label = usableLabel(event.key);
  if (!label) return;
  const current = loadKeyLegend();
  if (current[event.code] === label) return;
  publishKeyLegend({ ...current, [event.code]: label });
}

/** Suit getLayoutMap, y compris quand la disposition du système change. */
export function watchLayoutLegend(): () => void {
  const keyboard = layoutKeyboard();
  if (!keyboard) return () => {};
  let cancel = false;
  const read = () => {
    keyboard
      .getLayoutMap()
      .then((map) => {
        if (cancel) return;
        mapReady = true;
        mapBroken = false;
        publishKeyLegend(legendFromLayoutMap(map));
      })
      .catch(() => {
        if (cancel || mapReady) return;
        const firstBreak = !mapBroken;
        mapBroken = true;
        if (firstBreak) publishKeyLegend(readStoredLegend());
      });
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
}

export function bindingForDot(dot: number): KeyBinding | undefined {
  return KEY_BINDINGS.find((b) => b.dot === dot);
}

/** Retourne le point 1–8, ou null si la touche n'est pas une touche braille. */
export function dotFromKeyboardEvent(event: {
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): number | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  return BY_CODE.get(event.code)?.dot ?? null;
}
