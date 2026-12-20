import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { maskFromDots, pointsCode } from "@/lib/braille/dots";
import { ENCODE_MODES, IDLE_HINT, PRESS_TEMPOS } from "@/lib/braille/encode";
import { KEY_BINDINGS, chordKeyLine } from "@/lib/braille/keyboard";
import type { BrailleTable, EncodeMode } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { cx } from "./cx";
import { useChordInput, type ChordHandle } from "./useChordInput";

export type { ChordHandle };

type Props = {
  id?: string;
  /** page : le clavier est pris partout. focus : seulement quand ce bloc a le focus. */
  scope: "page" | "focus";
  mode: EncodeMode;
  tempo: number;
  table: BrailleTable;
  /** Cellule à montrer quand aucun accord n'est en cours. */
  restMask?: number;
  large?: boolean;
  shake?: boolean;
  shakeKey?: number;
  /** Entraînement : le signe de l'accord s'affiche. Session notée : seulement les points. */
  revealPending?: boolean;
  /** Sous la cellule : le code des points de l'accord en cours. */
  showCode?: boolean;
  ariaLabel?: string;
  /** À l'apparition, ce bloc prend le focus clavier. */
  autoFocus?: boolean;
  onCommit: (dots: number[]) => void;
  onUnknown: () => void;
  onPreview?: (dots: number[]) => void;
  onSpace?: () => void;
  onBackspace?: () => void;
  onClearDraft?: () => void;
  onEnter?: (dots: number[]) => void;
  /** Écriture explicite : Entrée valide l'accord, sans attendre après le relâchement. */
  acceptEnter?: boolean;
  onActivate?: () => void;
};

export const ChordControls = forwardRef<ChordHandle, Props>(function ChordControls(
  {
    id,
    scope,
    mode,
    tempo,
    table,
    restMask = 0,
    large = false,
    shake = false,
    shakeKey = 0,
    revealPending = false,
    showCode = false,
    ariaLabel,
    autoFocus = false,
    onCommit,
    onUnknown,
    onPreview,
    onSpace,
    onBackspace,
    onClearDraft,
    onEnter,
    acceptEnter = false,
    onActivate,
  },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(scope === "page");
  const listen = scope === "page" || armed;
  const chord = useChordInput({
    listen,
    mode,
    tempo,
    known: (dots) => dots.length > 0 && table.byMask.has(maskFromDots(dots)),
    onCommit,
    onUnknown,
    onPreview,
    onSpace,
    onBackspace,
    onClearDraft,
    onEnter,
    acceptEnter,
  });
  useImperativeHandle(ref, () => chord.api.current);
  useEffect(() => {
    if (!autoFocus) return;
    rootRef.current?.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  }, [autoFocus]);

  const previewMask = maskFromDots(chord.previewDots);
  const pending = chord.previewDots.length > 0 ? table.byMask.get(previewMask) : undefined;
  const shownMask = chord.previewDots.length > 0 ? previewMask : restMask;
  const shownLabel = revealPending && chord.previewDots.length > 0 ? (pending?.char ?? "") : "";
  const tempoLabel = PRESS_TEMPOS.find((entry) => entry.ms === tempo)?.label ?? "Immédiat";
  const status = chord.unknown
    ? "Accord inconnu."
    : chord.previewDots.length === 0
      ? IDLE_HINT[mode]
      : !pending
        ? "Aucun signe."
        : mode === "toggle-button"
          ? "Encodez."
          : mode === "press"
            ? tempo === 0
              ? "À l’appui."
              : `Tempo ${tempoLabel}.`
            : revealPending
              ? `Relâchez : ${pending.char}`
              : "Relâchez.";

  return (
    <div
      ref={rootRef}
      id={id}
      tabIndex={scope === "focus" ? 0 : -1}
      role={scope === "focus" ? "textbox" : undefined}
      aria-label={scope === "focus" ? (ariaLabel ?? "Saisie braille par accords") : undefined}
      onFocus={() => {
        setArmed(true);
        onActivate?.();
      }}
      onBlur={(event) => {
        if (scope === "page") return;
        const next = event.relatedTarget;
        if (next instanceof Node && rootRef.current?.contains(next)) return;
        setArmed(false);
        chord.cancelGesture();
      }}
      className="flex flex-col gap-3 outline-none"
    >
      <p
        className="flex h-16 items-center justify-center text-center text-lg text-muted"
        aria-live="polite"
      >
        {status}
      </p>
      <div key={shakeKey} className={cx("flex justify-center", shake && "shake")}>
        <BrailleCell
          mask={shownMask}
          size={large ? "lg" : "sm"}
          label={shownLabel}
          testId="chord-preview"
        />
      </div>
      {showCode ? (
        <p className="flex h-10 items-center justify-center text-center font-mono text-2xl">
          {chord.previewDots.length > 0 ? pointsCode(previewMask) : "\u00a0"}
        </p>
      ) : null}

      <p className="flex h-14 items-center justify-center text-center text-lg text-muted">
        {ENCODE_MODES.find((entry) => entry.id === mode)?.label}
        {mode === "press" ? ` · ${tempoLabel}` : ""}
      </p>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {KEY_BINDINGS.map((key) => {
          const latched =
            (mode === "toggle-release" || mode === "toggle-button") &&
            chord.previewDots.includes(key.dot);
          const legend = chord.keyLegend[key.code] ?? key.label;
          return (
            <button
              key={key.code}
              type="button"
              tabIndex={-1}
              data-chord-control
              data-testid={`dot-${key.dot}`}
              data-down={latched ? "1" : "0"}
              title={`Point ${key.dot}, touche ${legend}. Seulement en interrupteurs au bouton.`}
              aria-pressed={latched}
              aria-label={`Point ${key.dot}`}
              disabled={mode !== "toggle-button"}
              onPointerDown={(event) => {
                if (mode !== "toggle-button") return;
                event.preventDefault();
                try {
                  event.currentTarget.setPointerCapture(event.pointerId);
                } catch {
                  /* événement non capturable */
                }
                rootRef.current?.focus({ preventScroll: true });
                chord.pressSource(`ptr-${event.pointerId}`, key.dot);
              }}
              onPointerUp={(event) => chord.releaseSource(`ptr-${event.pointerId}`)}
              onPointerCancel={(event) => chord.releaseSource(`ptr-${event.pointerId}`)}
              className="btn chord-key flex h-14 touch-none flex-col items-center justify-center rounded-lg select-none"
            >
              <span className="text-lg leading-none font-medium">{legend}</span>
              <span className="mt-1 text-base">{key.dot}</span>
            </button>
          );
        })}
      </div>
      {mode === "toggle-button" ? (
        <button
          type="button"
          data-chord-control
          data-testid="braille-encode"
          title="Encoder l'accord dont les points sont allumés."
          onPointerDown={(event) => event.preventDefault()}
          onClick={chord.encodeToggles}
          disabled={chord.previewDots.length === 0}
          className="btn h-11 w-full rounded-lg text-lg font-semibold"
        >
          Encoder
        </button>
      ) : null}
      <p className="text-base leading-snug text-muted">
        Les points à l'écran ne se touchent qu'en mode interrupteurs au bouton.{" "}
        {chordKeyLine(chord.keyLegend)}
      </p>
    </div>
  );
});
