import { useEffect, useRef, useState } from "react";
import { pointsCode, pointsLabel } from "@/lib/braille/dots";
import { displayChar, formatDuration, formatInt } from "@/lib/braille/format";
import { levelById } from "@/lib/braille/levels";
import { getTable } from "@/lib/braille/tables";
import type { EncodeMode, ReadView, SessionState } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { ChordControls } from "./ChordControls";
import { cx } from "./cx";

export function SessionScreen({
  session,
  encode,
  tempo,
  onChord,
  onUnknown,
  onPreview,
  onCommit,
  onSpace,
  onBackspace,
  onClearDraft,
  onDraft,
  onFinish,
  onAbandon,
}: {
  session: SessionState;
  encode: EncodeMode;
  tempo: number;
  onChord: (dots: number[]) => void;
  onUnknown: () => void;
  onPreview: (dots: number[]) => void;
  onCommit: () => void;
  onSpace: () => void;
  onBackspace: () => void;
  onClearDraft: () => void;
  onDraft: (text: string) => void;
  onFinish: () => void;
  onAbandon: () => void;
}) {
  const [askQuit, setAskQuit] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState<string | null>(null);
  const skipAnswer = useRef<string | null>(null);
  const write = session.config.mode === "write";
  const done = session.index >= session.items.length;
  const total = session.items.length;
  const pct = total === 0 ? 0 : (Math.min(session.index, total) / total) * 100;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setPending(null);
  }, [session.index, session.draftText]);

  function submitAnswer(value: string) {
    if (skipAnswer.current === value) return;
    skipAnswer.current = value;
    queueMicrotask(() => {
      skipAnswer.current = null;
    });
    setPending(null);
    onDraft(value);
  }

  useEffect(() => {
    if (write) return;
    const node = document.getElementById("answer");
    if (node instanceof HTMLInputElement) node.focus({ preventScroll: true });
  }, [write, session.index]);

  useEffect(() => {
    const blocked =
      !write &&
      session.config.content === "chars" &&
      session.config.readCommit === "auto" &&
      session.notice?.blocking &&
      session.draftText !== "";
    if (!blocked) return;
    const node = document.getElementById("answer");
    if (node instanceof HTMLInputElement) node.select();
  }, [
    write,
    session.notice?.nonce,
    session.notice?.blocking,
    session.config.content,
    session.config.readCommit,
    session.draftText,
  ]);

  useEffect(() => {
    if (write || done) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("button, dialog, select")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const enter = event.code === "Enter" || event.code === "NumpadEnter";
      const space = event.code === "Space";
      const backspace = event.code === "Backspace";
      if (!enter && !space && !backspace) return;
      event.preventDefault();
      if (event.repeat && !backspace) return;
      const autoChar =
        session.config.content === "chars" && session.config.readCommit === "auto";
      if (enter) {
        if (!autoChar) onCommit();
      } else if (space) onSpace();
      else onBackspace();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [write, done, onCommit, onSpace, onBackspace, session]);

  useEffect(() => {
    if (!done) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Enter" && event.code !== "NumpadEnter") return;
      const target = event.target;
      if (target instanceof Element && target.closest("button, dialog, select")) return;
      event.preventDefault();
      onFinish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, onFinish]);

  const elapsed = now - session.startedAt;
  const table = getTable(session.config.tableId);
  const level =
    session.config.track === "levels" && session.config.mode !== "train"
      ? levelById(session.config.levelId)
      : undefined;

  return (
    <div
      className="session-hold min-h-full"
      onMouseDown={(event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("button")) event.preventDefault();
      }}
    >
      <header className="sticky top-0 z-20 border-b border-line bg-canvas">
        <div className="mx-auto flex h-16 w-full items-center justify-between gap-3 px-4">
          {askQuit ? (
            <div className="flex items-center gap-3 text-lg">
              <span>Quitter ?</span>
              <button
                type="button"
                data-action="quit"
                title="Quitter sans garder de score."
                onClick={onAbandon}
                className="btn min-h-9 rounded-md px-2.5 text-lg font-semibold"
              >
                Oui
              </button>
              <button
                type="button"
                title="Rester dans la session."
                onClick={() => setAskQuit(false)}
                className="btn min-h-9 rounded-md px-2.5 text-lg"
              >
                Non
              </button>
            </div>
          ) : (
            <button
              type="button"
              title="Abandonner la session, sans garder de score."
              onClick={() => setAskQuit(true)}
              className="btn min-h-9 rounded-md px-2.5 text-lg"
            >
              Quitter
            </button>
          )}
          <p className="text-lg font-medium tabular-nums">{formatDuration(elapsed)}</p>
          <p className="text-lg tabular-nums text-muted">
            <span className="sr-only">Progression </span>
            {formatInt(Math.min(session.index, total))} / {formatInt(total)}
          </p>
        </div>
        {level ? (
          <p title={level.hint} className="truncate px-4 pb-2 text-center text-lg font-medium">
            <span className="sr-only">Niveau en cours. </span>
            {level.title}
          </p>
        ) : null}
        <div className="h-1 bg-paper-2" aria-hidden="true">
          <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <div className="mx-auto flex w-full flex-col gap-6 px-4 py-6 pb-10">
        <div aria-live="polite" className="flex h-16 items-center justify-center text-center text-lg">
          {session.notice ? (
            <p className={session.notice.tone === "bad" ? "text-danger" : "text-ink"}>
              {session.notice.message}
            </p>
          ) : done ? (
            <p className="text-muted">Séquence parcourue.</p>
          ) : !write ? (
            <p className="text-muted">
              {session.config.content === "chars" && session.config.readCommit === "auto"
                ? "Tapez le signe."
                : "Nommez le signe, puis Entrée."}
            </p>
          ) : null}
        </div>

        {session.config.warn && !done ? (
          <div className="flex h-20 items-center justify-center gap-3">
            {session.notice?.reveal ? (
              <>
                <span className="text-base text-muted">Attendu</span>
                <span className="font-serif text-4xl leading-none">
                  {displayChar(session.notice.revealChar)}
                </span>
                <BrailleCell mask={session.notice.revealMask} size="sm" />
              </>
            ) : null}
          </div>
        ) : null}

        {session.config.content === "text" ? <WrittenLine session={session} /> : null}

        <div className="flex justify-center">
          {done ? (
            <p className="max-w-sm text-center text-xl leading-relaxed text-muted">
              {session.config.behavior === "correct"
                ? "Vous pouvez revenir en arrière pour corriger, ou afficher le score."
                : "C'est terminé."}
            </p>
          ) : write ? (
            <WritePrompt session={session} />
          ) : (
            <ReadPrompt session={session} />
          )}
        </div>

        {done ? null : write ? (
          <ChordControls
            scope="page"
            mode={encode}
            tempo={tempo}
            table={table}
            restMask={session.draftMask}
            large
            shake={session.notice?.tone === "bad"}
            shakeKey={session.notice?.nonce ?? 0}
            onCommit={onChord}
            onUnknown={onUnknown}
            onPreview={onPreview}
            onSpace={onSpace}
            onBackspace={onBackspace}
            onClearDraft={onClearDraft}
            onEnter={(dots) => (done ? onFinish() : onChord(dots))}
          />
        ) : (
          <div>
            <label htmlFor="answer" className="sr-only">
              Caractère correspondant
            </label>
            <input
              id="answer"
              title={
                session.config.content === "chars" && session.config.readCommit === "auto"
                  ? "Saisir le signe. Il est validé tout de suite."
                  : "Saisir le signe lu, puis Entrée."
              }
              value={pending ?? session.draftText}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="Votre réponse"
              onCompositionStart={() => setPending(session.draftText)}
              onCompositionEnd={(event) => submitAnswer(event.currentTarget.value)}
              onChange={(event) => {
                const native = event.nativeEvent;
                if (native instanceof InputEvent && native.isComposing) {
                  setPending(event.target.value);
                  return;
                }
                submitAnswer(event.target.value);
              }}
              className={cx(
                "min-h-12 w-full rounded-md border border-line bg-paper px-3 text-center font-serif text-4xl text-ink placeholder:font-sans placeholder:text-xl placeholder:text-muted",
                session.notice?.tone === "bad" && "shake border-danger",
              )}
            />
          </div>
        )}

        {done ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-action="backspace"
              title="Revenir au signe précédent pour le corriger."
              onClick={onBackspace}
              className="btn min-h-12 rounded-md text-lg font-medium"
            >
              Revenir
            </button>
            <button
              type="button"
              data-action="finish"
              title="Terminer et afficher le résultat."
              onClick={onFinish}
              className="btn min-h-12 rounded-md text-lg font-semibold"
            >
              Voir le score
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function WritePrompt({ session }: { session: SessionState }) {
  const item = session.items[session.index];
  if (!item) return null;
  if (session.config.content === "chars") {
    const space = item.char === " ";
    return (
      <div className="flex h-32 w-full items-center justify-center">
        <p
          id="current-glyph"
          className={space ? "text-5xl font-medium tracking-wide" : "font-serif text-9xl leading-none"}
        >
          {space ? "espace" : item.char}
        </p>
      </div>
    );
  }
  return (
    <p className="h-40 w-full overflow-y-auto text-center font-serif text-4xl leading-relaxed">
      {session.items.map((glyph, index) => {
        const current = index === session.index;
        const answer = session.answers[index];
        const wrong = session.config.warn && answer && !answer.correct;
        const space = glyph.char === " ";
        return (
          <span
            id={current ? "current-glyph" : undefined}
            key={index}
            className={cx(
              "rounded-sm",
              space && "inline-block w-[0.6em]",
              current && "bg-brass text-brass-ink",
              !current && index < session.index && wrong && "text-danger",
              !current && index < session.index && !wrong && "text-muted",
            )}
          >
            {space ? "\u00a0" : glyph.char}
          </span>
        );
      })}
    </p>
  );
}

function ReadGlyph({ mask, view, size }: { mask: number; view: ReadView; size: "sm" | "lg" }) {
  const code = (
    <span
      className={cx("font-mono", size === "lg" ? "text-4xl" : "text-xl")}
      aria-hidden={view === "both" ? true : undefined}
      aria-label={view === "codes" ? pointsLabel(mask) : undefined}
    >
      {pointsCode(mask)}
    </span>
  );
  if (view === "codes") return code;
  const cell = <BrailleCell mask={mask} size={size} />;
  if (view === "dots") return cell;
  return (
    <span className="flex flex-col items-center gap-1">
      {cell}
      {code}
    </span>
  );
}

function ReadPrompt({ session }: { session: SessionState }) {
  const index = session.index;
  const item = session.items[index];
  if (!item) return null;
  const text = session.config.content === "text";
  const view = session.config.readView;
  const before = text ? session.items.slice(Math.max(0, index - 2), index) : [];
  const after = text ? session.items.slice(index + 1, index + 3) : [];
  return (
    <div className="flex items-end justify-center gap-3 overflow-x-auto">
      {before.map((glyph, offset) => (
        <span key={`b${offset}`} className="opacity-40">
          <ReadGlyph mask={glyph.mask} view={view} size="sm" />
        </span>
      ))}
      <div id="current-glyph">
        <ReadGlyph mask={item.mask} view={view} size="lg" />
      </div>
      {after.map((glyph, offset) => (
        <span key={`a${offset}`} className="opacity-40">
          <ReadGlyph mask={glyph.mask} view={view} size="sm" />
        </span>
      ))}
    </div>
  );
}

function WrittenLine({ session }: { session: SessionState }) {
  const boxRef = useRef<HTMLParagraphElement>(null);
  const write = session.config.mode === "write";
  const table = getTable(session.config.tableId);
  const pieces: { text: string; wrong: boolean }[] = [];
  const end = Math.min(session.index, session.answers.length);
  for (let i = 0; i < end; i++) {
    const answer = session.answers[i];
    if (!answer) continue;
    let text = "";
    if (write) {
      if (answer.givenMask == null) continue;
      text =
        answer.givenMask === 0 ? " " : (table.byMask.get(answer.givenMask)?.char ?? "·");
    } else {
      text = answer.givenText ?? "";
    }
    pieces.push({ text, wrong: session.config.warn && !answer.correct });
  }
  const draft = !write && session.index < session.items.length ? session.draftText : "";
  const empty = pieces.length === 0 && draft === "";

  useEffect(() => {
    const node = boxRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [session.index, draft, pieces.length]);

  return (
    <div>
      <p className="mb-2 text-center text-base font-medium text-muted">Déjà écrit</p>
      <p
        ref={boxRef}
        className="h-32 overflow-y-auto text-center font-serif text-4xl leading-relaxed whitespace-pre-wrap"
        aria-label="Déjà écrit"
      >
        {empty ? <span className="text-muted">—</span> : null}
        {pieces.map((piece, index) => (
          <span key={index} className={piece.wrong ? "text-danger" : undefined}>
            {piece.text}
          </span>
        ))}
        {draft !== "" ? <span className="underline decoration-brass">{draft}</span> : null}
      </p>
    </div>
  );
}
