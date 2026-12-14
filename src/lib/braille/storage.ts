import { isEncodeMode, tempoMs } from "./encode";
import type { HistoryEntry, SessionConfig, SessionState } from "./types";
import { getTable } from "./tables";
import { summarize } from "./session";
import type { CharGroup } from "./types";

const HISTORY_KEY = "braillesolo.history.v1";
const CONFIG_KEY = "braillesolo.config.v1";
export const THEME_KEY = "braillesolo.theme";

const GROUPS: readonly CharGroup[] = ["lower", "upper", "accent", "digit", "punct", "symbol"];

export const defaultConfig = (): SessionConfig => ({
  mode: "write",
  content: "chars",
  source: "random",
  tableId: "igel",
  behavior: "block",
  warn: true,
  groups: ["lower", "accent"],
  charCount: 10,
  textLength: "short",
  importText: "",
  encode: "release",
  encodeTouched: false,
  tempo: 0,
  readView: "dots",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function loadConfig(): SessionConfig {
  const base = defaultConfig();
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return base;
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return base;
    const groups = Array.isArray(data.groups)
      ? data.groups.filter((g): g is CharGroup => typeof g === "string" && GROUPS.includes(g as CharGroup))
      : base.groups;
    const charCount = data.charCount === 10 || data.charCount === 20 || data.charCount === 40 ? data.charCount : base.charCount;
    return {
      mode: data.mode === "read" || data.mode === "train" ? data.mode : "write",
      content: data.content === "text" ? "text" : "chars",
      source: data.source === "import" ? "import" : "random",
      tableId: typeof data.tableId === "string" && getTable(data.tableId).id === data.tableId ? data.tableId : base.tableId,
      behavior: data.behavior === "correct" ? "correct" : "block",
      warn: typeof data.warn === "boolean" ? data.warn : base.warn,
      groups: groups.length > 0 ? groups : base.groups,
      charCount,
      textLength: data.textLength === "medium" || data.textLength === "long" ? data.textLength : "short",
      importText: typeof data.importText === "string" ? data.importText.slice(0, 4000) : "",
      encode: isEncodeMode(data.encode) ? data.encode : base.encode,
      encodeTouched: data.encodeTouched === true,
      tempo: tempoMs(data.tempo),
      readView: data.readView === "codes" || data.readView === "both" ? data.readView : "dots",
    };
  } catch {
    return base;
  }
}

export function saveConfig(config: SessionConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({ ...config, importText: config.importText.slice(0, 4000) }));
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
  };
}

export function loadHistory(): HistoryEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isHistory).slice(0, 30);
  } catch {
    return [];
  }
}

function isHistory(value: unknown): value is HistoryEntry {
  if (!isRecord(value)) return false;
  return typeof value.id === "string" && typeof value.at === "string" && typeof value.accuracy === "number";
}

export function saveHistory(entry: HistoryEntry): void {
  try {
    const prev = loadHistory().filter((item) => item.id !== entry.id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...prev].slice(0, 30)));
  } catch {
    /* ignore quota */
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}
