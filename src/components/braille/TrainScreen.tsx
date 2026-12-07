import { useState } from "react";
import { pointList, pointsLabel, toBrailleChar } from "@/lib/braille/dots";
import { displayChar } from "@/lib/braille/format";
import { dotFromKeyboardEvent } from "@/lib/braille/keyboard";
import { getTable } from "@/lib/braille/tables";
import type { BrailleTable } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { DotKeyboard } from "./DotKeyboard";

function codeOf(mask: number): string {
  const digits = pointList(mask).join(" ");
  return digits || "—";
}

function StandardResult({ text, table }: { text: string; table: BrailleTable }) {
  const chars = [...text.normalize("NFC")];
  if (chars.length === 0) {
    return <p className="text-center text-muted">Écrivez un caractère dans le champ Standard.</p>;
  }
  const large = chars.length === 1;
  return (
    <ul className="flex flex-wrap items-end justify-center gap-x-6 gap-y-5">
      {chars.map((ch, index) => {
        const entry = table.byChar.get(ch);
        return (
          <li key={`${ch}-${index}`} className="flex flex-col items-center gap-2">
            {entry ? (
              <BrailleCell mask={entry.mask} size={large ? "lg" : "sm"} />
            ) : (
              <span className="grid h-12 place-items-center text-sm text-muted">hors table</span>
            )}
            <span className="text-sm font-medium tabular-nums">{entry ? codeOf(entry.mask) : "—"}</span>
            <span className="text-xs text-muted">{ch === " " ? "espace" : ch}</span>
          </li>
        );
      })}
    </ul>
  );
}

function BrailleResult({ mask, used, table }: { mask: number; used: boolean; table: BrailleTable }) {
  if (!used) {
    return <p className="text-center text-muted">Composez une cellule avec A S D F J K L ;.</p>;
  }
  const entry = table.byMask.get(mask);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="font-serif text-7xl leading-none">{entry ? displayChar(entry.char) : "?"}</p>
      <p className="text-sm text-muted">
        {entry ? (entry.char === " " ? "espace" : codeOf(mask)) : `Aucun signe · ${codeOf(mask)}`}
      </p>
    </div>
  );
}

export function TrainScreen({ tableId, onBack }: { tableId: string; onBack: () => void }) {
  const table = getTable(tableId);
  const [standard, setStandard] = useState("");
  const [mask, setMask] = useState(0);
  const [used, setUsed] = useState(false);
  const [active, setActive] = useState<"standard" | "braille">("standard");

  const toggle = (dot: number) => {
    setMask((current) => current ^ (1 << (dot - 1)));
    setUsed(true);
    setActive("braille");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-serif text-4xl leading-none">Entraînement</h1>
        <button type="button" onClick={onBack} className="text-sm text-muted">
          Retour
        </button>
      </div>
      <p className="max-w-prose text-base leading-relaxed text-muted">
        Deux champs, une zone d'affichage. Rien n'est chronométré.
      </p>

      <div>
        <label htmlFor="standard" className="mb-2 block text-sm font-medium">
          Standard
        </label>
        <input
          id="standard"
          value={standard}
          maxLength={40}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Un caractère"
          onFocus={() => setActive("standard")}
          onChange={(event) => {
            setStandard(event.target.value);
            setActive("standard");
          }}
          className="min-h-12 w-full rounded-md border border-line bg-canvas px-3 text-base text-ink placeholder:text-muted"
        />
      </div>

      <div>
        <label htmlFor="braille-field" className="mb-2 block text-sm font-medium">
          Braille
        </label>
        <div
          id="braille-field"
          role="textbox"
          tabIndex={0}
          aria-label="Braille"
          aria-describedby="braille-hint"
          onFocus={() => setActive("braille")}
          onKeyDown={(event) => {
            const dot = dotFromKeyboardEvent(event);
            if (dot) {
              event.preventDefault();
              toggle(dot);
              return;
            }
            if (event.code === "Backspace") {
              event.preventDefault();
              setMask(0);
              setUsed(true);
              setActive("braille");
            }
          }}
          className="flex min-h-14 cursor-text items-center justify-between gap-3 rounded-md border border-line bg-canvas px-3"
        >
          <span className="font-serif text-3xl leading-none" aria-hidden="true">
            {used ? toBrailleChar(mask) : "·"}
          </span>
          <span className="text-sm text-muted">{used ? pointsLabel(mask) : "A S D F J K L ;"}</span>
        </div>
        <p id="braille-hint" className="mt-2 text-xs text-muted">
          A S D F J K L ; allument les points 7 3 2 1 4 5 6 8. Retour arrière efface.
        </p>
        <div className="mt-3" onMouseDown={(event) => event.preventDefault()}>
          <DotKeyboard mask={mask} onToggle={toggle} />
        </div>
      </div>

      <section aria-live="polite" className="rounded-lg border border-line bg-paper px-4 py-8">
        <h2 className="mb-6 text-center text-sm font-medium text-muted">Affichage</h2>
        <div className="flex min-h-36 items-center justify-center">
          {active === "standard" ? (
            <StandardResult text={standard} table={table} />
          ) : (
            <BrailleResult mask={mask} used={used} table={table} />
          )}
        </div>
      </section>
    </div>
  );
}
