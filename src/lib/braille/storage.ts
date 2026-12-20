import { isEncodeMode, tempoMs } from "./encode";
import { LEVELS, LEVEL_PASS, isLevelId } from "./levels";
import type { HistoryEntry, LevelPass, PracticeMode, SessionConfig, SessionState } from "./types";
import { getTable } from "./tables";
import { summarize } from "./session";
import type { CharGroup } from "./types";

const HISTORY_KEY = "braillesolo.history.v1";
const CONFIG_KEY = "braillesolo.config.v1";
const PROGRESS_KEY = "braillesolo.progress.v1";
export const THEME_KEY = "braillesolo.theme";

const GROUPS: readonly CharGroup[] = ["lower", "upper", "accent", "digit", "punct", "symbol"];

export const defaultConfig = (): SessionConfig => ({
  mode: "write",
  track: "free",
  levelId: LEVELS[0].id,
  content: "chars",
  source: "random",
  tableId: "igel",
  behavior: "block",
  warn: true,
  groups: ["lower", "accent"],
  textGroups: [...GROUPS],
  charCount: 10,
  textLength: "short",
  importText: "",
  encode: "release",
  encodeTouched: false,
  tempo: 0,
  readView: "dots",
  readCommit: "enter",
  writeCommit: "auto",
  speech: false,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function chosenGroups(value: unknown, fallback: readonly CharGroup[]): CharGroup[] {
  if (!Array.isArray(value)) return [...fallback];
  const groups = value.filter(
    (group): group is CharGroup => typeof group === "string" && GROUPS.includes(group as CharGroup),
  );
  return groups.length > 0 ? groups : [...fallback];
}

export function loadConfig(): SessionConfig {
  const base = defaultConfig();
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return base;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return base;
    const charCount =
      data.charCount === 10 || data.charCount === 20 || data.charCount === 40
        ? data.charCount
        : base.charCount;
    return {
      mode: data.mode === "read" || data.mode === "train" ? data.mode : "write",
      track: data.track === "levels" ? "levels" : "free",
      levelId: isLevelId(data.levelId) ? data.levelId : base.levelId,
      content: data.content === "text" ? "text" : "chars",
      source: data.source === "import" ? "import" : "random",
      tableId:
        typeof data.tableId === "string" && getTable(data.tableId).id === data.tableId
          ? data.tableId
          : base.tableId,
      behavior: data.behavior === "correct" ? "correct" : "block",
      warn: typeof data.warn === "boolean" ? data.warn : base.warn,
      groups: chosenGroups(data.groups, base.groups),
      textGroups: chosenGroups(data.textGroups, base.textGroups),
      charCount,
      textLength:
        data.textLength === "medium" || data.textLength === "long" ? data.textLength : "short",
      importText: typeof data.importText === "string" ? data.importText.slice(0, 4000) : "",
      encode: isEncodeMode(data.encode) ? data.encode : base.encode,
      encodeTouched: data.encodeTouched === true,
      tempo: tempoMs(data.tempo),
      readView: data.readView === "codes" || data.readView === "both" ? data.readView : "dots",
      readCommit: data.readCommit === "auto" ? "auto" : "enter",
      writeCommit: data.writeCommit === "enter" ? "enter" : "auto",
      speech: typeof data.speech === "boolean" ? data.speech : base.speech,
    };
  } catch {
    return base;
  }
}

export function saveConfig(config: SessionConfig): void {
  try {
    localStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({ ...config, importText: config.importText.slice(0, 4000) }),
    );
  } catch {
    /* quota / private mode */
  }
}

export function toHistory(state: SessionState): HistoryEntry {
  const stats = summarize(state);
  return {
    id: state.id,
    at: new Date(state.endedAt ?? Date.now()).toISOString(),
    mode: state.config.mode,
    content: state.config.content,
    source: state.config.source,
    tableId: state.config.tableId,
    tableName: getTable(state.config.tableId).name,
    behavior: state.config.behavior,
    warn: state.config.warn,
    elapsedMs: stats.elapsedMs,
    characters: stats.characters,
    cpm: stats.cpm,
    accuracy: stats.accuracy,
    wrongAttempts: stats.wrongAttempts,
    corrections: stats.corrections,
    remainingErrors: stats.remainingErrors,
    adjustMs: stats.adjustMs,
    levelId: state.config.track === "levels" ? state.config.levelId : null,
  };
}

export function loadHistory(): HistoryEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter(isHistory)
      .slice(0, 30)
      .map((entry) => ({
        ...entry,
        adjustMs: typeof entry.adjustMs === "number" ? entry.adjustMs : 0,
        levelId: typeof entry.levelId === "string" ? entry.levelId : null,
      }));
  } catch {
    return [];
  }
}

function isHistory(value: unknown): value is HistoryEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.at === "string" &&
    typeof value.accuracy === "number"
  );
}

export function saveHistory(entry: HistoryEntry): void {
  try {
    const prev = loadHistory().filter((item) => item.id !== entry.id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...prev].slice(0, 30)));
  } catch {
    /* ignore quota */
  }
}

export function loadProgress(): LevelPass[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isPass);
  } catch {
    return [];
  }
}

function isPass(value: unknown): value is LevelPass {
  if (!isRecord(value)) return false;
  return (
    isLevelId(value.levelId) &&
    (value.mode === "write" || value.mode === "read") &&
    typeof value.accuracy === "number" &&
    typeof value.at === "string"
  );
}

function writeProgress(passes: LevelPass[]): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(passes));
  } catch {
    /* ignore quota */
  }
}

/** Garde la meilleure précision d'un niveau réussi. Les autres sessions ne changent rien. */
export function savePass(entry: HistoryEntry): LevelPass[] {
  const current = loadProgress();
  if (!entry.levelId || entry.mode === "train" || entry.accuracy < LEVEL_PASS) return current;
  const prev = current.find((pass) => pass.levelId === entry.levelId && pass.mode === entry.mode);
  const better = entry.accuracy >= (prev?.accuracy ?? 0);
  const next: LevelPass = {
    levelId: entry.levelId,
    mode: entry.mode,
    accuracy: Math.max(entry.accuracy, prev?.accuracy ?? 0),
    at: better ? entry.at : (prev?.at ?? entry.at),
  };
  const passes = [
    next,
    ...current.filter((pass) => pass.levelId !== next.levelId || pass.mode !== next.mode),
  ];
  writeProgress(passes);
  return passes;
}

/**
 * Efface l'historique, et les niveaux réussis qui vont avec.
 * Sans mode : tout. Avec mode : seulement ce mode.
 */
export function clearHistory(mode?: PracticeMode): {
  history: HistoryEntry[];
  passes: LevelPass[];
} {
  const history = mode ? loadHistory().filter((entry) => entry.mode !== mode) : [];
  const passes = mode ? loadProgress().filter((pass) => pass.mode !== mode) : [];
  try {
    if (history.length === 0) localStorage.removeItem(HISTORY_KEY);
    else localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    /* ignore */
  }
  if (passes.length === 0) {
    try {
      localStorage.removeItem(PROGRESS_KEY);
    } catch {
      /* ignore */
    }
  } else {
    writeProgress(passes);
  }
  return { history, passes };
}

export type HistoryStats = {
  sessions: number;
  characters: number;
  elapsedMs: number;
  adjustMs: number;
  accuracy: number;
  cpm: number;
};

export function historyStats(entries: readonly HistoryEntry[]): HistoryStats {
  let characters = 0;
  let elapsedMs = 0;
  let adjustMs = 0;
  let weighted = 0;
  for (const entry of entries) {
    const chars = Number.isFinite(entry.characters) ? entry.characters : 0;
    characters += chars;
    elapsedMs += Number.isFinite(entry.elapsedMs) ? entry.elapsedMs : 0;
    adjustMs += Number.isFinite(entry.adjustMs) ? entry.adjustMs : 0;
    if (Number.isFinite(entry.accuracy)) weighted += entry.accuracy * chars;
  }
  const minutes = elapsedMs / 60_000;
  return {
    sessions: entries.length,
    characters,
    elapsedMs,
    adjustMs,
    accuracy: characters > 0 ? weighted / characters : Number.NaN,
    cpm: minutes > 0 ? characters / minutes : Number.NaN,
  };
}
