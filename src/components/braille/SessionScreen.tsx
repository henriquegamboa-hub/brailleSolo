import { useEffect, useState } from "react";
import { pointsLabel } from "@/lib/braille/dots";
import { displayChar, formatDuration, formatInt } from "@/lib/braille/format";
import { dotFromKeyboardEvent } from "@/lib/braille/keyboard";
import type { SessionState } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { cx } from "./cx";
import { DotKeyboard } from "./DotKeyboard";

export function SessionScreen({
  session,
  onToggle,
  onCommit,
  onSpace,
  onBackspace,
  onDraft,
  onFinish,
  onAbandon,
}: {
  session: SessionState;
  onToggle: (dot: number) => void;
  onCommit: () => void;
  onSpace: () => void;
  onBackspace: () => void;
  onDraft: (text: string) => void;
  onFinish: () => void;
  onAbandon: () => void;
}) {
  const [askQuit, setAskQuit] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const write = session.config.mode === "write";
  const done = session.index >= session.items.length;
  const total = session.items.length;
  const pct = total === 0 ? 0 : (Math.min(session.index, total) / total) * 100;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (write) return;
    const node = document.getElementById("answer");
    if (node instanceof HTMLInputElement) node.focus();
  }, [write, session.index]);

  useEffect(() => {
    const node = document.getElementById("current-glyph");
    node?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [session.index]);

  useEffect(() => {
    if (!write) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const action = (event.target as HTMLElement | null)?.dataset?.action;
      const dot = dotFromKeyboardEvent(event);
      if (dot) {
        event.preventDefault();
        onToggle(dot);
        return;
      }
      if (event.code === "Space") {
        if (action === "space") return;
        event.preventDefault();
        onSpace();
        return;
      }
      if (event.code === "Backspace") {
        if (action === "backspace") return;
        event.preventDefault();
        onBackspace();
        return;
      }
      if (event.code === "Enter" || event.code === "NumpadEnter") {
        if (action === "commit" || action === "finish" || action === "quit") return;
        event.preventDefault();
        if (done) onFinish();
        else onCommit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [write, done, onToggle, onSpace, onBackspace, onCommit, onFinish]);

  const elapsed = now - session.startedAt;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-4 py-3">
          {askQuit ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>Quitter ?</span>
              <button type="button" data-action="quit" onClick={onAbandon} className="font-semibold">
                Oui
              </button>
              <button type="button" onClick={() => setAskQuit(false)} className="text-muted">
                Non
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setAskQuit(true)} className="text-sm text-muted">
              Quitter
            </button>
          )}
          <p className="text-sm font-medium tabular-nums">{formatDuration(elapsed)}</p>
          <p className="text-sm tabular-nums text-muted">
            <span className="sr-only">Progression </span>
            {formatInt(Math.min(session.index, total))} / {formatInt(total)}
          </p>
        </div>
        <div className="h-1 bg-paper-2" aria-hidden="true">
          <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6 pb-10">
        <div aria-live="polite" className="min-h-6 text-center text-sm">
          {session.notice ? (
            <p className={session.notice.tone === "bad" ? "text-danger" : "text-ink"}>{session.notice.message}</p>
          ) : (
            <p className="text-muted">
              {done
                ? "Séquence parcourue."
                : write
                  ? "Composez la cellule, puis validez."
                  : "Nommez le signe, puis validez."}
            </p>
          )}
        </div>

        {session.notice?.reveal ? (
          <div className="mt-3 flex items-center justify-center gap-3">
            <span className="text-xs text-muted">Attendu</span>
            <span className="font-serif text-2xl leading-none">{displayChar(session.notice.revealChar)}</span>
            <BrailleCell mask={session.notice.revealMask} size="sm" />
          </div>
        ) : null}

        <div className="flex justify-center">
          {done ? (
            <p className="max-w-sm text-center text-base leading-relaxed text-muted">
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
            <div className={cx("flex flex-col items-center", session.notice?.tone === "bad" && "shake")} key={session.notice?.nonce ?? 0}>
              <div className="cell-well rounded-lg px-6 py-5">
                <BrailleCell mask={session.draftMask} size="lg" />
              </div>
              <p className="mt-2 text-sm text-muted">{pointsLabel(session.draftMask)}</p>
            </div>
          ) : (
            <div>
              <label htmlFor="answer" className="sr-only">
                Caractère correspondant
              </label>
              <input
                id="answer"
                value={session.draftText}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Votre réponse"
                onChange={(event) => onDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onCommit();
                  } else if (event.key === " ") {
                    event.preventDefault();
                    if (session.draftText === "") onSpace();
                  } else if (event.key === "Backspace" && session.draftText === "") {
                    event.preventDefault();
                    onBackspace();
                  }
                }}
                className={cx(
                  "min-h-12 w-full rounded-md border border-line bg-paper px-3 text-center font-serif text-2xl text-ink placeholder:font-sans placeholder:text-base placeholder:text-muted",
                  session.notice?.tone === "bad" && "shake border-danger",
                )}
              />
            </div>
          )}

          {done ? null : write ? <DotKeyboard mask={session.draftMask} onToggle={onToggle} /> : null}

          {done ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-action="backspace"
                onClick={onBackspace}
                className="min-h-12 rounded-md border border-line bg-paper text-sm font-medium"
              >
                Revenir
              </button>
              <button
                type="button"
                data-action="finish"
                onClick={onFinish}
                className="min-h-12 rounded-md bg-brass text-sm font-semibold text-brass-ink"
              >
                Voir le score
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-action="backspace"
                onClick={onBackspace}
                className="min-h-12 rounded-md border border-line bg-paper text-sm font-medium"
              >
                Effacer
              </button>
              <button
                type="button"
                data-action="space"
                onClick={onSpace}
                className="min-h-12 rounded-md border border-line bg-paper text-sm font-medium"
              >
                Espace
              </button>
              <button
                type="button"
                data-action="commit"
                onClick={onCommit}
                className="min-h-12 rounded-md bg-brass text-sm font-semibold text-brass-ink"
              >
                Valider
              </button>
            </div>
          )}
      </div>
    </div>
  );
}

function WritePrompt({ session }: { session: SessionState }) {
  const item = session.items[session.index];
  if (!item) return null;
  if (session.config.content === "chars") {
    return item.char === " " ? (
      <p className="text-3xl font-medium tracking-wide">espace</p>
    ) : (
      <p id="current-glyph" className="font-serif text-7xl leading-none">
        {item.char}
      </p>
    );
  }
  return (
    <p className="max-h-40 w-full overflow-y-auto text-center font-serif text-2xl leading-relaxed">
      {session.items.map((glyph, index) => {
        const current = index === session.index;
        const answer = session.answers[index];
        const wrong = session.config.warn && answer && !answer.correct;
        if (glyph.char === " ") {
          return current ? (
            <span id="current-glyph" key={index} className="rounded-sm bg-brass px-1 text-brass-ink">
              ␣
            </span>
          ) : (
            <span key={index}> </span>
          );
        }
        return (
          <span
            id={current ? "current-glyph" : undefined}
            key={index}
            className={cx(
              "rounded-sm",
              current && "bg-brass px-0.5 text-brass-ink",
              !current && index < session.index && wrong && "text-danger",
              !current && index < session.index && !wrong && "text-muted",
            )}
          >
            {glyph.char}
          </span>
        );
      })}
    </p>
  );
}

function ReadPrompt({ session }: { session: SessionState }) {
  const index = session.index;
  const item = session.items[index];
  if (!item) return null;
  const text = session.config.content === "text";
  const before = text ? session.items.slice(Math.max(0, index - 2), index) : [];
  const after = text ? session.items.slice(index + 1, index + 3) : [];
  return (
    <div className="flex items-end justify-center gap-3">
      {before.map((glyph, offset) => (
        <span key={`b${offset}`} className="opacity-40">
          <BrailleCell mask={glyph.mask} size="sm" />
        </span>
      ))}
      <div id="current-glyph" className="cell-well rounded-lg px-6 py-5">
        <BrailleCell mask={item.mask} size="lg" />
      </div>
      {after.map((glyph, offset) => (
        <span key={`a${offset}`} className="opacity-40">
          <BrailleCell mask={glyph.mask} size="sm" />
        </span>
      ))}
    </div>
  );
}
