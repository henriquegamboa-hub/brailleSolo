import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { buildDrill, buildFreshDrill, drillSignature } from "@/lib/braille/build";
import { preferredEncode } from "@/lib/braille/encode";
import {
  chordKeyLine,
  loadKeyLegend,
  serverKeyLegend,
  subscribeKeyLegend,
  watchLayoutLegend,
} from "@/lib/braille/keyboard";
import {
  LEVELS,
  LEVEL_PASS,
  applyLevel,
  currentLevelId,
  isLevelOpen,
  isLevelPassed,
  levelById,
  withHighestLevel,
} from "@/lib/braille/levels";
import {
  applyBackspace,
  applyChord,
  applyCommit,
  applyDraft,
  applyWriteEnter,
  applyFinish,
  applyPreview,
  applySpace,
  applyUnknown,
  freshSession,
  summarize,
} from "@/lib/braille/session";
import {
  THEME_KEY,
  clearHistory,
  defaultConfig,
  loadConfig,
  loadHistory,
  loadProgress,
  saveConfig,
  saveHistory,
  savePass,
  toHistory,
} from "@/lib/braille/storage";
import { getTable } from "@/lib/braille/tables";
import type {
  EncodeMode,
  HistoryEntry,
  LevelPass,
  PracticeMode,
  SessionConfig,
  SessionState,
} from "@/lib/braille/types";
import { Mark } from "./Mark";
import { ResultsScreen } from "./ResultsScreen";
import { SessionScreen } from "./SessionScreen";
import { SessionsScreen } from "./SessionsScreen";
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
  const [passes, setPasses] = useState<LevelPass[]>([]);
  const [view, setView] = useState<"setup" | "table" | "train" | "sessions">("setup");
  const [frameWidth, setFrameWidth] = useState(FRAME_DEFAULT);
  const keyLegend = useSyncExternalStore(subscribeKeyLegend, loadKeyLegend, serverKeyLegend);
  const frameRef = useRef<HTMLDivElement>(null);
  const saved = useRef<string | null>(null);
  const lastRandom = useRef<string | null>(null);

  useEffect(() => watchLayoutLegend(), []);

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
    const progress = loadProgress();
    if (!loaded.encodeTouched) loaded.encode = preferredEncode();
    setConfig(withHighestLevel(loaded, progress));
    setHistory(loadHistory());
    setPasses(progress);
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
    const entry = toHistory(session);
    saveHistory(entry);
    setHistory(loadHistory());
    const nextPasses = savePass(entry);
    setPasses(nextPasses);
    setConfig((current) => {
      if (current.levelId !== currentLevelId(current.mode, passes)) return current;
      return withHighestLevel(current, nextPasses);
    });
  }, [session, passes]);

  const phase = session?.endedAt ? "results" : session ? "session" : view;
  const levelSource = phase === "results" && session ? session.config : config;
  const currentLevel =
    levelSource.track === "levels" && levelSource.mode !== "train"
      ? levelById(levelSource.levelId)
      : undefined;

  const patch = (partial: Partial<SessionConfig>) =>
    setConfig((current) => {
      const next = { ...current, ...partial };
      const switched =
        (partial.mode !== undefined && partial.mode !== current.mode) ||
        (partial.track !== undefined && partial.track !== current.track);
      return switched ? withHighestLevel(next, passes) : next;
    });

  const leave = () => {
    setSession(null);
    setView("setup");
  };

  const start = () => {
    if (config.mode === "train") {
      setView("train");
      return;
    }
    const ready = applyLevel(config);
    if (ready.track === "levels" && !isLevelOpen(ready.levelId, ready.mode, passes)) return;
    const random = ready.track !== "levels" && ready.source === "random";
    const built = buildFreshDrill(
      ready,
      getTable(ready.tableId),
      random ? lastRandom.current : null,
    );
    if (!built.ok) return;
    if (random) lastRandom.current = drillSignature(built.items);
    setSession(freshSession(ready, built.items));
  };

  const continueNext = () => {
    if (!session || session.config.track !== "levels" || session.config.mode === "train") return;
    const index = LEVELS.findIndex((item) => item.id === session.config.levelId);
    const next = index >= 0 ? LEVELS[index + 1] : undefined;
    if (!next) return;
    const passed =
      summarize(session).accuracy >= LEVEL_PASS ||
      isLevelPassed(session.config.levelId, session.config.mode, passes);
    if (!passed) return;
    const ready = applyLevel({ ...session.config, levelId: next.id });
    const built = buildDrill(ready, getTable(ready.tableId));
    if (!built.ok) return;
    setConfig(ready);
    setSession(freshSession(ready, built.items));
  };

  const clearSessions = (mode?: PracticeMode) => {
    const next = clearHistory(mode);
    setHistory(next.history);
    setPasses(next.passes);
    setConfig((current) => {
      if (isLevelOpen(current.levelId, current.mode, next.passes)) return current;
      return withHighestLevel(current, next.passes);
    });
  };

  const themeSwitch = (
    <div role="group" aria-label="Thème" className="flex rounded-md border border-line p-0.5">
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
  );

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
              onChord={(dots) =>
                setSession((current) => (current ? applyChord(current, dots) : current))
              }
              onUnknown={() => setSession((current) => (current ? applyUnknown(current) : current))}
              onPreview={(dots) =>
                setSession((current) => (current ? applyPreview(current, dots) : current))
              }
              onCommit={() => setSession((current) => (current ? applyCommit(current) : current))}
              onWriteEnter={(dots) =>
                setSession((current) => (current ? applyWriteEnter(current, dots) : current))
              }
              onRestart={() =>
                setSession((current) =>
                  current ? freshSession(current.config, current.items) : current,
                )
              }
              onSpace={() => setSession((current) => (current ? applySpace(current) : current))}
              onBackspace={() =>
                setSession((current) => (current ? applyBackspace(current) : current))
              }
              onClearDraft={() =>
                setSession((current) =>
                  current ? { ...current, draftMask: 0, notice: null } : current,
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
              {phase === "setup" ? (
                <header className="border-b border-line">
                  <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 px-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Mark />
                      <div>
                        <p className="title font-serif text-4xl leading-none">BrailleSolo</p>
                        <p className="mt-1 text-lg text-muted">Lecture, écriture, entraînement</p>
                        {currentLevel ? (
                          <p title={currentLevel.hint} className="mt-1 text-lg font-medium">
                            <span className="sr-only">Niveau en cours. </span>
                            {currentLevel.title}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <DocButton
                            label="À propos"
                            title="Ouvrir le résumé de BrailleSolo."
                            headingId="about-title"
                          >
                            <h2 id="about-title" className="title font-serif text-6xl leading-none">
                              À propos
                            </h2>
                            <p className="mt-2 text-lg text-muted">
                              v{__APP_VERSION__} ({__GIT_COMMIT__}) · {__BUILD_DATE__}
                            </p>
                            <div className="mt-4 flex flex-col gap-3 text-xl leading-relaxed">
                              <p>
                                BrailleSolo sert à s'entraîner au braille, seul, dans le navigateur.
                                Rien ne quitte cet appareil.
                              </p>
                              <p>
                                Trois usages. En écriture, le signe s'affiche et vous composez la
                                cellule. En lecture, la cellule s'affiche et vous nommez le signe.
                                En entraînement, les deux sens restent ouverts, sans score.
                              </p>
                              <p>
                                La table intégrée est Igel : une cellule par signe. Les sessions
                                notées restent dans le navigateur.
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
                                Choisissez le mode. Hors entraînement, choisissez aussi le contenu
                                et la source.
                              </li>
                              <li>
                                Caractères propose des signes isolés. Texte propose une phrase.
                                Aléatoire pioche dans les familles cochées. Importé découpe le texte
                                collé. Les signes absents de la table sont laissés de côté.
                              </li>
                              <li>
                                En écriture, le mode d'accord se choisit avant la session.
                                Relâchement, appui, interrupteurs au relâchement : l'accord forme la
                                cellule. Interrupteurs au bouton : les points s'allument, puis
                                Encoder. Automatique valide dès l'accord. Explicite attend Entrée.
                                Un accord inconnu est refusé.
                              </li>
                              <li>{chordKeyLine(keyLegend)}</li>
                              <li>
                                En lecture, l'affichage est Points, Codes ou Les deux. Automatique
                                valide dès la saisie, et Entrée attend la touche, en caractères
                                comme en texte. En texte, la saisie déjà faite reste affichée.
                              </li>
                              <li>
                                Entrée valide, sauf en lecture automatique et en écriture
                                automatique. Espace valide un espace. Retour arrière efface la
                                saisie, ou revient au signe précédent. Alt arrête la voix du signe
                                ou du mot en cours. Ctrl la redit. Recommencer relance la même
                                séquence. Après Quitter, une nouvelle session aléatoire en tire une
                                autre.
                              </li>
                              <li>
                                Bloquant n'avance qu'avec la bonne cellule : le temps d'ajustement
                                court jusqu'à la bonne saisie. Correction avance tout de suite, et
                                Revenir rectifie : ce temps court jusqu'au retour à l'endroit
                                quitté. Le score l'affiche avec le reste.
                              </li>
                              <li>
                                L'avertissement, s'il est actif, montre l'erreur en rouge. La
                                réponse attendue s'affiche après deux erreurs sur le même signe.
                                Sinon, le mode bloquant dit seulement de réessayer. Si
                                l'avertissement et la sortie vocale sont actifs, un son clair
                                confirme une bonne saisie et un son plus grave signale l'erreur.
                              </li>
                              <li>
                                La sortie vocale se choisit ici et reste en mémoire. En écriture,
                                elle dit le caractère, ou le mot complet. En lecture, elle dit les
                                points ; en texte, le mot complet, puis les points. En entraînement,
                                elle dit le caractère ou les points de la zone active, et le mot
                                complet quand un espace ou une ponctuation ferme le mot. Avec
                                l'avertissement, un son clair suit une bonne saisie et un son plus
                                grave suit une erreur. Elle se coupe aussi sur place. Quitter un
                                écran, la désactiver ou terminer une session coupe la parole.
                              </li>
                              <li>
                                Niveaux suit un parcours, des lettres a–j jusqu'aux phrases. Le nom
                                du niveau en cours reste en haut de la page. 90 % dans le même mode
                                ouvre le niveau suivant. Niveau suivant le lance aussitôt. Libre
                                laisse choisir les familles et le texte.
                              </li>
                              <li>
                                Voir la table montre les accords présents, dans la grille des
                                lettres, accents, chiffres et signes. Commencer lance la session
                                notée. Ouvrir lance l'entraînement. Gérer les sessions montre les
                                totaux et permet d'effacer, tout ou par mode. Sombre et Clair se
                                souviennent du thème.
                              </li>
                              <li>
                                Copier, Sauvegarder et Exporter portent sur ce que vous avez écrit,
                                en entraînement, en écriture et en lecture. Ils restent inactifs
                                tant que rien n'est écrit. Copier place le texte dans le
                                presse-papier. En Braille caractère, il place le code de l'accord.
                                En Braille texte, il place les codes des cellules.
                                Sauvegarder enregistre dans Téléchargements une archive zip avec le
                                texte en UTF-8 (.txt), terminé par un saut de ligne, et les codes
                                des cellules (.dot). En entraînement, les archives s'appellent
                                entrainement-braille-caractere, entrainement-clavier-caractere,
                                entrainement-braille-texte et entrainement-clavier-texte. En
                                écriture, l'archive s'appelle ecriture-sortie. En lecture,
                                lecture-sortie. Exporter crée un PDF avec le texte, puis les
                                cellules, les signes et les codes, dans les couleurs du thème,
                                sombre ou clair. Après le clic, le bouton affiche Copié, ZIP ou
                                PDF pendant deux secondes. Il devient gris, et le texte reste
                                blanc.
                              </li>
                            </ul>
                          </DocButton>
                        </div>
                      </div>
                    </div>
                    {themeSwitch}
                  </div>
                </header>
              ) : (
                <header className="sticky top-0 z-20 border-b border-line bg-canvas">
                  <div className="mx-auto flex h-16 w-full items-center justify-between gap-3 px-4">
                    <button
                      type="button"
                      title="Revenir à la première page."
                      onClick={leave}
                      className="btn min-h-9 rounded-md px-2.5 text-lg"
                    >
                      Quitter
                    </button>
                    {currentLevel ? (
                      <p
                        title={currentLevel.hint}
                        className="min-w-0 flex-1 truncate text-center text-lg font-medium"
                      >
                        <span className="sr-only">Niveau en cours. </span>
                        {currentLevel.title}
                      </p>
                    ) : null}
                    {themeSwitch}
                  </div>
                </header>
              )}
              <main className="mx-auto w-full px-4 py-6 pb-16">
                {phase === "results" && session ? (
                  <ResultsScreen
                    session={session}
                    passes={passes}
                    onRetry={() => setSession(freshSession(session.config, session.items))}
                    onNew={() => setSession(null)}
                    onNext={continueNext}
                  />
                ) : phase === "table" ? (
                  <TableScreen table={getTable(config.tableId)} />
                ) : phase === "train" ? (
                  <TrainScreen
                    tableId={config.tableId}
                    encode={config.encode}
                    tempo={config.tempo}
                    speech={config.speech}
                    onSpeech={(speech) => patch({ speech })}
                  />
                ) : phase === "sessions" ? (
                  <SessionsScreen history={history} onClear={clearSessions} />
                ) : (
                  <SetupScreen
                    config={config}
                    passes={passes}
                    onChange={patch}
                    onStart={start}
                    onTable={() => setView("table")}
                    onManage={() => setView("sessions")}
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
