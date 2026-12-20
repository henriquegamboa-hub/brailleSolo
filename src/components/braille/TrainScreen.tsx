import { Fragment, type ReactNode, useEffect, useState } from "react";
import { maskFromDots, pointsCode } from "@/lib/braille/dots";
import { displayChar } from "@/lib/braille/format";
import { growingCue, spokenChar, spokenDots, useSpokenCue } from "@/lib/braille/speech";
import { getTable } from "@/lib/braille/tables";
import type { BrailleTable, EncodeMode } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { ChordControls } from "./ChordControls";
import { cx } from "./cx";

const TEXT_LIMIT = 40;

function cellsOf(text: string): string[] {
  return [...text.normalize("NFC")];
}

/**
 * Une cellule par jeton, séparés par une espace.
 * Cellule vide : 0. Hors table : ?. Le fichier se termine par un saut de ligne.
 */
function brailleCodes(text: string, table: BrailleTable): string {
  const tokens = cellsOf(text).map((ch) => {
    const entry = table.byChar.get(ch);
    if (!entry) return "?";
    return entry.mask === 0 ? "0" : pointsCode(entry.mask);
  });
  return `${tokens.join(" ")}\n`;
}

let saveSlot = 0;

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.name = `save-${saveSlot}-${filename}`;
  saveSlot += 1;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.target = frame.name;
  document.body.append(frame, link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    frame.remove();
    URL.revokeObjectURL(url);
  }, 30000);
}

type ActionZone = "sign" | "code" | "braille" | "keys";

function TrainActions({
  copyTitle,
  onCopy,
  disabled,
  saveTitle,
  onSave,
  feedback,
}: {
  copyTitle: string;
  onCopy: () => void;
  disabled: boolean;
  saveTitle?: string;
  onSave?: () => void;
  feedback: string | null;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        title={copyTitle}
        aria-label={copyTitle}
        disabled={disabled}
        onClick={onCopy}
        className="btn min-h-11 rounded-md px-3 text-lg"
      >
        Copier
      </button>
      {onSave ? (
        <button
          type="button"
          title={saveTitle}
          aria-label={saveTitle}
          disabled={disabled}
          onClick={onSave}
          className="btn min-h-11 rounded-md px-3 text-lg"
        >
          Sauvegarder
        </button>
      ) : null}
      {feedback ? (
        <p className="text-lg" aria-hidden="true">
          {feedback}
        </p>
      ) : null}
    </div>
  );
}

function TrainRow({
  title,
  description,
  pairs,
}: {
  title: string;
  description: string;
  pairs: {
    input: ReactNode;
    output: ReactNode;
    inputActions?: ReactNode;
    outputActions?: ReactNode;
  }[];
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
          <div>
            {pair.input}
            {pair.inputActions}
          </div>
          <div>
            <div className="flex min-h-48 items-center justify-center rounded-md border border-line bg-paper px-3 py-6">
              {pair.output}
            </div>
            {pair.outputActions}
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

/**
 * Zone qui a le focus.
 * Saisie braille : le caractère. En texte, le mot complet quand il se ferme.
 * Saisie clavier : les points. En texte, le mot complet quand il se ferme.
 */
type TrainZone = "sign" | "glyph" | "braille" | "keys";

function trainCue(
  zone: TrainZone,
  pulse: number,
  committed: { char: string; n: number } | null,
  typedChar: string,
  brailleText: string,
  standard: string,
  table: BrailleTable,
): { key: string; text: string } {
  if (zone === "sign") {
    if (!committed) return { key: "", text: "" };
    return { key: `sign:${committed.n}:${pulse}`, text: spokenChar(committed.char) };
  }
  if (zone === "glyph") {
    if (typedChar === "") return { key: "", text: "" };
    const entry = table.byChar.get(typedChar);
    return {
      key: `glyph:${typedChar}:${pulse}`,
      text: entry ? spokenDots(entry.mask) : "hors table",
    };
  }
  if (zone === "braille") {
    const text = growingCue(brailleText, spokenChar);
    if (text === "") return { key: "", text: "" };
    return { key: `braille:${brailleText}:${pulse}`, text };
  }
  const text = growingCue(standard, (ch) => {
    const mask = table.byChar.get(ch)?.mask ?? -1;
    return spokenDots(mask);
  });
  if (text === "") return { key: "", text: "" };
  return { key: `keys:${standard}:${pulse}`, text };
}

export function TrainScreen({
  tableId,
  encode,
  tempo,
  speech,
  onSpeech,
}: {
  tableId: string;
  encode: EncodeMode;
  tempo: number;
  speech: boolean;
  onSpeech: (speech: boolean) => void;
}) {
  const table = getTable(tableId);
  const [zone, setZone] = useState<TrainZone>("sign");
  const [pulse, setPulse] = useState(0);
  const [standard, setStandard] = useState("");
  const [brailleText, setBrailleText] = useState("");
  const [sign, setSign] = useState<{ char: string; mask: number } | null>(null);
  const [committed, setCommitted] = useState<{ char: string; n: number } | null>(null);
  const [unknownSign, setUnknownSign] = useState(false);
  const [typedChar, setTypedChar] = useState("");
  const [notice, setNotice] = useState<{ id: number; zone: ActionZone; text: string } | null>(null);
  const cue = trainCue(zone, pulse, committed, typedChar, brailleText, standard, table);
  useSpokenCue(speech, cue.key, cue.text);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function showNotice(actionZone: ActionZone, text: string) {
    setNotice((current) => ({ id: (current?.id ?? 0) + 1, zone: actionZone, text }));
  }

  function feedback(actionZone: ActionZone): string | null {
    return notice?.zone === actionZone ? notice.text : null;
  }

  async function copyValue(actionZone: ActionZone, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showNotice(actionZone, "Copié.");
    } catch {
      showNotice(actionZone, "Copie impossible.");
    }
  }

  function saveText(actionZone: ActionZone, stem: string, text: string) {
    downloadText(`${stem}.txt`, text);
    downloadText(`${stem}.brl`, brailleCodes(text, table));
    const names =
      actionZone === "braille" ? "braille.txt et braille.brl" : "clavier.txt et clavier.brl";
    showNotice(actionZone, `${names} enregistrés dans Téléchargements.`);
  }

  const typedEntry = typedChar === "" ? undefined : table.byChar.get(typedChar);

  function focusZone(next: TrainZone) {
    setZone(next);
    setPulse((n) => n + 1);
  }

  function rememberSign(char: string | null) {
    setCommitted((prev) => (char ? { char, n: (prev?.n ?? 0) + 1 } : null));
  }

  function appendBraille(dots: number[]) {
    const entry = table.byMask.get(maskFromDots(dots));
    if (!entry) return;
    setZone("braille");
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
      <div className="flex flex-col gap-4">
        <h1 className="title font-serif text-7xl leading-none">Entraînement</h1>
        <div className="sr-only" aria-live="polite">
          {notice ? <span key={notice.id}>{notice.text}</span> : null}
        </div>
        <button
          type="button"
          role="switch"
          title="Couper ou réactiver la sortie vocale. Le choix est conservé."
          aria-checked={speech}
          onClick={() => onSpeech(!speech)}
          className="btn flex min-h-11 items-center justify-between gap-4 rounded-md px-3 py-3 text-left"
        >
          <span>
            <span className="block text-lg font-medium">Sortie vocale</span>
            <span className="mt-1 block text-base leading-snug text-white/80">
              {speech
                ? "Dit le signe ou les points. En texte, le mot complet à la fin du mot."
                : "Coupée."}
            </span>
          </span>
          <span
            className={cx(
              "relative h-7 w-12 shrink-0 rounded-full p-0.5",
              speech ? "bg-white/25" : "bg-black/40",
            )}
            aria-hidden="true"
          >
            <span
              className={cx(
                "block size-6 rounded-full transition-transform",
                speech ? "translate-x-5 bg-white" : "bg-white/55",
              )}
            />
          </span>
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
                autoFocus
                onActivate={() => {
                  focusZone("sign");
                  if (sign) rememberSign(sign.char);
                }}
                onCommit={(dots) => {
                  const mask = maskFromDots(dots);
                  const entry = table.byMask.get(mask);
                  setZone("sign");
                  setSign(entry ? { char: entry.char, mask } : null);
                  setUnknownSign(!entry && dots.length > 0);
                  rememberSign(entry ? entry.char : null);
                }}
                onUnknown={() => {
                  setZone("sign");
                  setSign(null);
                  setUnknownSign(true);
                  rememberSign(null);
                }}
                onPreview={previewSign}
                onBackspace={() => {
                  setZone("sign");
                  setSign(null);
                  setUnknownSign(false);
                  rememberSign(null);
                }}
                onClearDraft={() => {
                  setZone("sign");
                  setSign(null);
                  setUnknownSign(false);
                  rememberSign(null);
                }}
              />
            ),
            output: <SignResult sign={sign} unknown={unknownSign} />,
            outputActions: (
              <TrainActions
                copyTitle="Copier le caractère."
                disabled={sign === null}
                feedback={feedback("sign")}
                onCopy={() => {
                  if (sign) void copyValue("sign", sign.char);
                }}
              />
            ),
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
                  onFocus={() => focusZone("glyph")}
                  onChange={(event) => {
                    const chars = [...event.target.value.normalize("NFC")];
                    setZone("glyph");
                    setTypedChar(chars.at(-1) ?? "");
                  }}
                  className="min-h-12 w-full rounded-md border border-line bg-canvas px-3 text-center font-serif text-4xl text-ink placeholder:font-sans placeholder:text-xl placeholder:text-muted"
                />
              </>
            ),
            output: <CharCellResult char={typedChar} table={table} />,
            outputActions: (
              <TrainActions
                copyTitle="Copier le code."
                disabled={!typedEntry}
                feedback={feedback("code")}
                onCopy={() => {
                  if (typedEntry) void copyValue("code", pointsCode(typedEntry.mask));
                }}
              />
            ),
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
                  onActivate={() => focusZone("braille")}
                  onCommit={appendBraille}
                  onUnknown={() => setZone("braille")}
                  onSpace={() => {
                    setZone("braille");
                    setBrailleText((current) => (current + " ").slice(0, TEXT_LIMIT));
                  }}
                  onBackspace={() => {
                    setZone("braille");
                    setBrailleText((current) => cellsOf(current).slice(0, -1).join(""));
                  }}
                />
              </div>
            ),
            inputActions: (
              <TrainActions
                copyTitle="Copier le texte braille."
                saveTitle="Enregistre braille.txt en UTF-8 et braille.brl, les codes des cellules."
                disabled={brailleText === ""}
                feedback={feedback("braille")}
                onCopy={() => void copyValue("braille", brailleText)}
                onSave={() => saveText("braille", "braille", brailleText)}
              />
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
                  onFocus={() => focusZone("keys")}
                  onChange={(event) => {
                    setZone("keys");
                    setStandard(event.target.value);
                  }}
                  className="min-h-12 w-full rounded-md border border-line bg-canvas px-3 text-xl text-ink placeholder:text-muted"
                />
              </>
            ),
            inputActions: (
              <TrainActions
                copyTitle="Copier le texte du clavier."
                saveTitle="Enregistre clavier.txt en UTF-8 et clavier.brl, les codes des cellules."
                disabled={standard === ""}
                feedback={feedback("keys")}
                onCopy={() => void copyValue("keys", standard)}
                onSave={() => saveText("keys", "clavier", standard)}
              />
            ),
            output: <CellResult text={standard} table={table} empty="Aucune cellule." />,
          },
        ]}
      />
    </div>
  );
}
