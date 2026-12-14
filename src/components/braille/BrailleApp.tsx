import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { buildDrill } from "@/lib/braille/build";
import { preferredEncode } from "@/lib/braille/encode";
import {
  applyBackspace,
  applyChord,
  applyCommit,
  applyDraft,
  applyFinish,
  applyPreview,
  applySpace,
  applyUnknown,
  freshSession,
} from "@/lib/braille/session";
import {
  THEME_KEY,
  clearHistory,
  defaultConfig,
  loadConfig,
  loadHistory,
  saveConfig,
  saveHistory,
  toHistory,
} from "@/lib/braille/storage";
import { getTable } from "@/lib/braille/tables";
import type { EncodeMode, HistoryEntry, SessionConfig, SessionState } from "@/lib/braille/types";
import { Mark } from "./Mark";
import { ResultsScreen } from "./ResultsScreen";
import { SessionScreen } from "./SessionScreen";
import { SetupScreen } from "./SetupScreen";
import { TableScreen } from "./TableScreen";
import { TrainScreen } from "./TrainScreen";

const FRAME_MIN = 480;
const FRAME_DEFAULT = 1040;

function clampFrameWidth(value: number) {
  if (typeof window === "undefined") return value;
  const max = window.innerWidth;
  const min = Math.min(FRAME_MIN, max);
  return Math.round(Math.min(max, Math.max(min, value)));
}

function DocButton({
  label,
  title,
  headingId,
  children,
}: {
  label: string;
  title: string;
  headingId: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        title={title}
        onClick={() => {
          const dialog = dialogRef.current;
          if (dialog && !dialog.open) dialog.showModal();
        }}
        className="btn min-h-8 rounded-md px-2.5 text-lg"
      >
        {label}
      </button>
      <dialog
        ref={dialogRef}
        className="help-dialog"
        aria-labelledby={headingId}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <div className="p-5">
          {children}
          <form method="dialog" className="mt-5">
            <button
              type="submit"
              title="Fermer cette fenêtre."
              className="btn min-h-11 rounded-md px-4 text-lg font-semibold"
            >
              Fermer
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}

export function BrailleApp() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [hydrated, setHydrated] = useState(false);
  const [config, setConfig] = useState<SessionConfig>(defaultConfig);
  const [session, setSession] = useState<SessionState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [view, setView] = useState<"setup" | "table" | "train">("setup");
  const [frameWidth, setFrameWidth] = useState(FRAME_DEFAULT);
  const frameRef = useRef<HTMLDivElement>(null);
  const saved = useRef<string | null>(null);

  useEffect(() => {
    const onResize = () => setFrameWidth((current) => clampFrameWidth(current));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function startResize(side: "left" | "right", event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const pointerId = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(pointerId);
    } catch {
      /* pointeur synthétique */
    }
    const startX = event.clientX;
    const startWidth = frameRef.current?.getBoundingClientRect().width ?? frameWidth;
    const move = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== pointerId) return;
      const delta = pointerEvent.clientX - startX;
      const next = side === "right" ? startWidth + delta * 2 : startWidth - delta * 2;
      setFrameWidth(clampFrameWidth(next));
    };
    const end = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function nudgeFrame(side: "left" | "right", event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.shiftKey ? 48 : 16;
    const outward = side === "left" ? event.key === "ArrowLeft" : event.key === "ArrowRight";
    setFrameWidth((current) => clampFrameWidth(current + (outward ? step : -step)));
  }

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") setTheme(stored);
    const loaded = loadConfig();
    if (!loaded.encodeTouched) loaded.encode = preferredEncode();
    setConfig(loaded);
    setHistory(loadHistory());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated || config.encodeTouched) return;
    const narrow = window.matchMedia("(max-width: 767px)");
    const coarse = window.matchMedia("(pointer: coarse) and (max-width: 1024px)");
    const apply = () => {
      const next: EncodeMode = narrow.matches || coarse.matches ? "toggle-button" : "release";
      setConfig((current) =>
        current.encodeTouched || current.encode === next ? current : { ...current, encode: next },
      );
    };
    narrow.addEventListener("change", apply);
    coarse.addEventListener("change", apply);
    return () => {
      narrow.removeEventListener("change", apply);
      coarse.removeEventListener("change", apply);
    };
  }, [hydrated, config.encodeTouched]);

  useEffect(() => {
    if (!hydrated) return;
    saveConfig(config);
  }, [config, hydrated]);

  useEffect(() => {
    if (!session?.endedAt || saved.current === session.id) return;
    saved.current = session.id;
    saveHistory(toHistory(session));
    setHistory(loadHistory());
  }, [session]);

  const phase = session?.endedAt ? "results" : session ? "session" : view;

  const patch = (partial: Partial<SessionConfig>) =>
    setConfig((current) => ({ ...current, ...partial }));

  const start = () => {
    if (config.mode === "train") {
      setView("train");
      return;
    }
    const built = buildDrill(config, getTable(config.tableId));
    if (!built.ok) return;
    setSession(freshSession(config, built.items));
  };

  return (
    <div className="flex h-dvh justify-center overflow-hidden bg-canvas text-ink">
      <div
        ref={frameRef}
        style={{ "--bs-frame": `${frameWidth}px` } as CSSProperties}
        className="relative flex h-full w-full max-w-full flex-col overflow-hidden md:w-(--bs-frame)"
      >
        <div
          role="separator"
          aria-orientation="vertical"
          title="Glisser pour changer la largeur."
          aria-label="Bord gauche"
          aria-valuemin={FRAME_MIN}
          aria-valuenow={frameWidth}
          tabIndex={-1}
          onPointerDown={(event) => startResize("left", event)}
          onKeyDown={(event) => nudgeFrame("left", event)}
          className="absolute inset-y-0 left-0 z-30 hidden w-3 cursor-ew-resize touch-none md:block"
        >
          <span className="frame-edge pointer-events-none absolute inset-y-0 left-0 w-[3px]" />
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          title="Glisser pour changer la largeur."
          aria-label="Bord droit"
          aria-valuemin={FRAME_MIN}
          aria-valuenow={frameWidth}
          tabIndex={-1}
          onPointerDown={(event) => startResize("right", event)}
          onKeyDown={(event) => nudgeFrame("right", event)}
          className="absolute inset-y-0 right-0 z-30 hidden w-3 cursor-ew-resize touch-none md:block"
        >
          <span className="frame-edge pointer-events-none absolute inset-y-0 right-0 w-[3px]" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
      {phase === "session" && session ? (
        <SessionScreen
          key={session.id}
          session={session}
          encode={config.encode}
          tempo={config.tempo}
          onChord={(dots) => setSession((current) => (current ? applyChord(current, dots) : current))}
          onUnknown={() => setSession((current) => (current ? applyUnknown(current) : current))}
          onPreview={(dots) =>
            setSession((current) => (current ? applyPreview(current, dots) : current))
          }
          onCommit={() => setSession((current) => (current ? applyCommit(current) : current))}
          onSpace={() => setSession((current) => (current ? applySpace(current) : current))}
          onBackspace={() => setSession((current) => (current ? applyBackspace(current) : current))}
          onClearDraft={() =>
            setSession((current) =>
              current ? { ...current, draftMask: 0, holding: false, notice: null } : current,
            )
          }
          onDraft={(text) =>
            setSession((current) => (current ? applyDraft(current, text) : current))
          }
          onFinish={() => setSession((current) => (current ? applyFinish(current) : current))}
          onAbandon={() => setSession(null)}
        />
      ) : (
        <>
          <header className="border-b border-line">
            <div
              className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 px-4 py-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Mark />
                <div>
                  <p className="title font-serif text-4xl leading-none">BrailleSolo</p>
                  <p className="mt-1 text-lg text-muted">Lecture, écriture, entraînement</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <DocButton
                      label="À propos"
                      title="Ouvrir le résumé de BrailleSolo."
                      headingId="about-title"
                    >
                      <h2 id="about-title" className="title font-serif text-6xl leading-none">
                        À propos
                      </h2>
                      <div className="mt-4 flex flex-col gap-3 text-xl leading-relaxed">
                        <p>
                          BrailleSolo sert à s'entraîner au braille, seul, dans le navigateur. Rien
                          ne quitte cet appareil.
                        </p>
                        <p>
                          Trois usages. En écriture, le signe s'affiche et vous composez la cellule.
                          En lecture, la cellule s'affiche et vous nommez le signe. En entraînement,
                          les deux sens restent ouverts, sans score.
                        </p>
                        <p>
                          La table intégrée est Igel : une cellule par signe. Les sessions notées
                          restent dans le navigateur.
                        </p>
                      </div>
                    </DocButton>
                    <DocButton
                      label="Utilisation"
                      title="Ouvrir le mode d'emploi d'une session."
                      headingId="use-title"
                    >
                      <h2 id="use-title" className="title font-serif text-6xl leading-none">
                        Utilisation
                      </h2>
                      <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-xl leading-relaxed">
                        <li>
                          Choisissez le mode. Hors entraînement, choisissez aussi le contenu et la
                          source.
                        </li>
                        <li>
                          Caractères propose des signes isolés. Texte propose une phrase. Aléatoire
                          pioche dans les familles cochées. Importé découpe le texte collé. Les
                          signes absents de la table sont laissés de côté.
                        </li>
                        <li>
                          En écriture, le mode d'accord se choisit avant la session. Relâchement,
                          appui, interrupteurs au relâchement : l'accord valide la cellule.
                          Interrupteurs au bouton : les points s'allument, puis Encoder. Le point 7
                          donne la majuscule, le point 8 l'accent. Un accord inconnu est refusé.
                        </li>
                        <li>
                          En lecture, l'affichage est Points, Codes ou Les deux. Tapez le signe,
                          puis Entrée. En texte, la saisie déjà faite reste affichée.
                        </li>
                        <li>
                          Bloquant n'avance qu'avec la bonne cellule. Correction avance tout de
                          suite, et Revenir rectifie.
                        </li>
                        <li>
                          L'avertissement, s'il est actif, montre l'erreur en rouge et la réponse
                          attendue. Sinon, le mode bloquant dit seulement de réessayer.
                        </li>
                        <li>
                          Voir la table montre les accords présents, dans la grille des lettres,
                          accents, chiffres et signes. Commencer lance la session notée. Ouvrir
                          lance l'entraînement. Sombre et Clair se souviennent du thème.
                        </li>
                      </ul>
                    </DocButton>
                  </div>
                </div>
              </div>
              <div
                role="group"
                aria-label="Thème"
                className="flex rounded-md border border-line p-0.5"
              >
                <button
                  type="button"
                  title="Afficher l'interface en sombre."
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                  className="btn min-h-9 rounded px-2.5 text-lg"
                >
                  Sombre
                </button>
                <button
                  type="button"
                  title="Afficher l'interface en clair."
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                  className="btn min-h-9 rounded px-2.5 text-lg"
                >
                  Clair
                </button>
              </div>
            </div>
          </header>
          <main className="mx-auto w-full px-4 py-6 pb-16">
            {phase === "results" && session ? (
              <ResultsScreen
                session={session}
                onRetry={() => setSession(freshSession(session.config, session.items))}
                onNew={() => setSession(null)}
              />
            ) : phase === "table" ? (
              <TableScreen table={getTable(config.tableId)} onBack={() => setView("setup")} />
            ) : phase === "train" ? (
              <TrainScreen
                tableId={config.tableId}
                encode={config.encode}
                tempo={config.tempo}
                onBack={() => setView("setup")}
              />
            ) : (
              <SetupScreen
                config={config}
                history={history}
                onChange={patch}
                onStart={start}
                onTable={() => setView("table")}
                onClearHistory={() => {
                  clearHistory();
                  setHistory([]);
                }}
              />
            )}
          </main>
        </>
      )}
        </div>
      </div>
    </div>
  );
}
