import { useEffect, useRef, useState } from "react";
import { buildDrill } from "@/lib/braille/build";
import {
  applyBackspace,
  applyCommit,
  applyDraft,
  applyFinish,
  applySpace,
  applyToggle,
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
import type { HistoryEntry, SessionConfig, SessionState } from "@/lib/braille/types";
import { Mark } from "./Mark";
import { ResultsScreen } from "./ResultsScreen";
import { SessionScreen } from "./SessionScreen";
import { SetupScreen } from "./SetupScreen";
import { TableScreen } from "./TableScreen";
import { TrainScreen } from "./TrainScreen";

export function BrailleApp() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [hydrated, setHydrated] = useState(false);
  const [config, setConfig] = useState<SessionConfig>(defaultConfig);
  const [session, setSession] = useState<SessionState | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [view, setView] = useState<"setup" | "table" | "train">("setup");
  const saved = useRef<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") setTheme(stored);
    setConfig(loadConfig());
    setHistory(loadHistory());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme, hydrated]);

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

  const patch = (partial: Partial<SessionConfig>) => setConfig((current) => ({ ...current, ...partial }));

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
    <div className="min-h-dvh bg-canvas text-ink">
      {phase === "session" && session ? (
        <SessionScreen
          key={session.id}
          session={session}
          onToggle={(dot) => setSession((current) => (current ? applyToggle(current, dot) : current))}
          onCommit={() => setSession((current) => (current ? applyCommit(current) : current))}
          onSpace={() => setSession((current) => (current ? applySpace(current) : current))}
          onBackspace={() => setSession((current) => (current ? applyBackspace(current) : current))}
          onDraft={(text) => setSession((current) => (current ? applyDraft(current, text) : current))}
          onFinish={() => setSession((current) => (current ? applyFinish(current) : current))}
          onAbandon={() => setSession(null)}
        />
      ) : (
        <>
          <header className="border-b border-line">
            <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-4 py-4">
              <div className="flex items-center gap-3">
                <Mark />
                <div>
                  <p className="font-serif text-xl leading-none">BrailleSolo</p>
                  <p className="mt-1 text-sm text-muted">Lecture, écriture, entraînement</p>
                </div>
              </div>
              <div role="group" aria-label="Thème" className="flex rounded-md border border-line p-0.5">
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                  className={`min-h-9 rounded px-2.5 text-sm ${theme === "dark" ? "bg-ink text-canvas" : "text-muted"}`}
                >
                  Sombre
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                  className={`min-h-9 rounded px-2.5 text-sm ${theme === "light" ? "bg-ink text-canvas" : "text-muted"}`}
                >
                  Clair
                </button>
              </div>
            </div>
          </header>
          <main className="mx-auto w-full max-w-xl px-4 py-6 pb-16">
            {phase === "results" && session ? (
              <ResultsScreen
                session={session}
                onRetry={() => setSession(freshSession(session.config, session.items))}
                onNew={() => setSession(null)}
              />
            ) : phase === "table" ? (
              <TableScreen table={getTable(config.tableId)} onBack={() => setView("setup")} />
            ) : phase === "train" ? (
              <TrainScreen tableId={config.tableId} onBack={() => setView("setup")} />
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
  );
}
