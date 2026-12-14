/**
 * MAPPING CLAVIER — seul endroit à modifier pour réassigner les touches.
 *
 * Perkins 8 points, touches physiques US ANSI :
 *   A S D F J K L ;  →  points 7 3 2 1 4 5 6 8
 *
 * On lit `event.code` (position physique), pas le caractère gravé.
 * Clavier visé : US ANSI. Pour en changer plus tard, modifiez uniquement ce tableau.
 */
export type KeyBinding = {
  /** `KeyboardEvent.code` de la touche physique. */
  code: string;
  /** Étiquette affichée (légende US ANSI). */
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
  const labels = KEY_BINDINGS.map((key) => legend[key.code] ?? key.label);
  const name =
    legend.KeyA === "Q" && legend.Semicolon === "M"
      ? "AZERTY"
      : legend.KeyA === "A" && legend.Semicolon === ";"
        ? "QWERTY"
        : "";
  const row = `${labels.slice(0, 4).join(" ")} et ${labels.slice(4).join(" ")}`;
  return `${name ? `${name} : ` : ""}${row} sont les points 7 3 2 1 4 5 6 8.`;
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