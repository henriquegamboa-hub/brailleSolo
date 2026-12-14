import { Fragment, type ReactNode, useState } from "react";
import { maskFromDots, pointsCode } from "@/lib/braille/dots";
import { displayChar } from "@/lib/braille/format";
import { getTable } from "@/lib/braille/tables";
import type { BrailleTable, EncodeMode } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { ChordControls } from "./ChordControls";

const TEXT_LIMIT = 40;

function cellsOf(text: string): string[] {
  return [...text.normalize("NFC")];
}

function TrainRow({
  title,
  description,
  pairs,
}: {
  title: string;
  description: string;
  pairs: { input: ReactNode; output: ReactNode }[];
}) {
  const wide = pairs.length > 1;
  return (
    <section
      className={
        wide
          ? "grid items-start gap-4 rounded-lg border border-line p-4 lg:grid-cols-2 xl:grid-cols-[minmax(16rem,1.4fr)_minmax(12rem,1fr)_minmax(10rem,0.8fr)_minmax(12rem,1fr)]"
          : "grid items-start gap-4 rounded-lg border border-line p-4 lg:grid-cols-2"
      }
    >
      <div className={wide ? "lg:col-span-2 xl:col-span-4" : "lg:col-span-2"}>
        <h2 className="title font-serif text-4xl leading-none">{title}</h2>
        <p className="mt-2 max-w-prose text-lg leading-relaxed text-muted">{description}</p>
      </div>
      {pairs.map((pair, index) => (
        <Fragment key={index}>
          <div>{pair.input}</div>
          <div className="flex min-h-48 items-center justify-center rounded-md border border-line bg-paper px-3 py-6">
            {pair.output}
          </div>
        </Fragment>
      ))}
    </section>
  );
}

function CellResult({ text, table, empty }: { text: string; table: BrailleTable; empty: string }) {
  const chars = cellsOf(text);
  if (chars.length === 0) {
    return <p className="text-center text-lg text-muted">{empty}</p>;
  }
  const large = chars.length === 1;
  return (
    <ul className="flex flex-wrap items-end justify-center gap-2">
      {chars.map((ch, index) => {
        const entry = table.byChar.get(ch);
        return (
          <li key={`${ch}-${index}`}>
            {entry ? (
              <BrailleCell mask={entry.mask} size={large ? "lg" : "sm"} label={displayChar(ch)} />
            ) : (
              <span className="grid h-12 place-items-center text-lg text-muted">hors table</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CharCellResult({ char, table }: { char: string; table: BrailleTable }) {
  if (char === "") {
    return <p className="text-center text-lg text-muted">Aucune cellule.</p>;
  }
  const entry = table.byChar.get(char);
  if (!entry) {
    return <p className="text-center text-lg text-muted">hors table</p>;
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <BrailleCell mask={entry.mask} size="lg" label={displayChar(char)} />
      <p className="text-center font-mono text-4xl">{pointsCode(entry.mask)}</p>
    </div>
  );
}

function SignResult({
  sign,
  unknown,
}: {
  sign: { char: string; mask: number } | null;
  unknown: boolean;
}) {
  if (unknown) {
    return <p className="text-center text-lg text-muted">Accord inconnu.</p>;
  }
  if (sign === null) {
    return <p className="text-center text-lg text-muted">Aucun signe.</p>;
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-center font-serif text-9xl leading-none">{displayChar(sign.char)}</p>
      <p className="text-center font-mono text-4xl">{pointsCode(sign.mask)}</p>
    </div>
  );
}

export function TrainScreen({
  tableId,
  encode,
  tempo,
  onBack,
}: {
  tableId: string;
  encode: EncodeMode;
  tempo: number;
  onBack: () => void;
}) {
  const table = getTable(tableId);
  const [standard, setStandard] = useState("");
  const [brailleText, setBrailleText] = useState("");
  const [sign, setSign] = useState<{ char: string; mask: number } | null>(null);
  const [unknownSign, setUnknownSign] = useState(false);
  const [typedChar, setTypedChar] = useState("");

  function appendBraille(dots: number[]) {
    const entry = table.byMask.get(maskFromDots(dots));
    if (!entry) return;
    setBrailleText((current) => (current + entry.char).slice(0, TEXT_LIMIT));
  }

  function previewSign(dots: number[]) {
    if (dots.length === 0) return;
    const mask = maskFromDots(dots);
    const entry = table.byMask.get(mask);
    if (!entry) return;
    setSign({ char: entry.char, mask });
    setUnknownSign(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="title font-serif text-7xl leading-none">Entraînement</h1>
        <button
          type="button"
          title="Revenir aux options."
          onClick={onBack}
          className="btn min-h-9 rounded-md px-2.5 text-lg"
        >
          Retour
        </button>
      </div>

      <TrainRow
        title="Braille caractère"
        description="À gauche, un accord affiche le caractère et son code. À droite, un caractère tapé affiche la cellule et son code."
        pairs={[
          {
            input: (
          <ChordControls
            id="braille-sign"
            scope="focus"
            mode={encode}
            tempo={tempo}
            table={table}
            large
            revealPending
            showCode
            ariaLabel="Braille caractère"
            onCommit={(dots) => {
              const mask = maskFromDots(dots);
              const entry = table.byMask.get(mask);
              setSign(entry ? { char: entry.char, mask } : null);
              setUnknownSign(!entry && dots.length > 0);
            }}
            onUnknown={() => {
              setSign(null);
              setUnknownSign(true);
            }}
            onPreview={previewSign}
            onBackspace={() => {
              setSign(null);
              setUnknownSign(false);
            }}
            onClearDraft={() => {
              setSign(null);
              setUnknownSign(false);
            }}
          />
            ),
            output: <SignResult sign={sign} unknown={unknownSign} />,
          },
          {
            input: (
              <>
                <label htmlFor="typed-char" className="sr-only">
                  Caractère
                </label>
                <input
                  id="typed-char"
                  title="Un caractère dont la cellule et le code s'affichent à droite."
                  value={typedChar}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Un caractère"
                  onChange={(event) => {
                    const chars = [...event.target.value.normalize("NFC")];
                    setTypedChar(chars.at(-1) ?? "");
                  }}
                  className="min-h-12 w-full rounded-md border border-line bg-canvas px-3 text-center font-serif text-4xl text-ink placeholder:font-sans placeholder:text-xl placeholder:text-muted"
                />
              </>
            ),
            output: <CharCellResult char={typedChar} table={table} />,
          },
        ]}
      />

      <TrainRow
        title="Braille texte"
        description="Les accords s'ajoutent à la suite, comme sur un clavier. Les cellules du texte s'affichent à droite."
        pairs={[
          {
            input: (
          <div>
            <p
              className="mb-3 flex min-h-12 items-center rounded-md border border-line bg-canvas px-3 font-serif text-xl whitespace-pre-wrap"
              aria-live="polite"
            >
              {brailleText === "" ? (
                <span className="font-sans text-muted">Les accords s'ajoutent ici.</span>
              ) : (
                brailleText
              )}
            </p>
            <ChordControls
              id="braille-text"
              scope="focus"
              mode={encode}
              tempo={tempo}
              table={table}
              ariaLabel="Braille texte"
              onCommit={appendBraille}
              onUnknown={() => undefined}
              onSpace={() => setBrailleText((current) => (current + " ").slice(0, TEXT_LIMIT))}
              onBackspace={() =>
                setBrailleText((current) => cellsOf(current).slice(0, -1).join(""))
              }
            />
          </div>
            ),
            output: <CellResult text={brailleText} table={table} empty="Aucune cellule." />,
          },
        ]}
      />

      <TrainRow
        title="Clavier standard"
        description="Saisissez au clavier. Les cellules du texte s'affichent à droite."
        pairs={[
          {
            input: (
          <>
            <label htmlFor="standard" className="sr-only">
              Clavier standard
            </label>
            <input
              id="standard"
              title="Texte dont les cellules s'affichent à droite."
              value={standard}
              maxLength={TEXT_LIMIT}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Un texte"
              onChange={(event) => setStandard(event.target.value)}
              className="min-h-12 w-full rounded-md border border-line bg-canvas px-3 text-xl text-ink placeholder:text-muted"
            />
          </>
            ),
            output: <CellResult text={standard} table={table} empty="Aucune cellule." />,
          },
        ]}
      />
    </div>
  );
}
