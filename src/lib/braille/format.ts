export function displayChar(ch: string): string {
  if (ch === " ") return "␣";
  return ch;
}

/** Une entrée par caractère, après normalisation NFC. */
export function cellsOf(text: string): string[] {
  return [...text.normalize("NFC")];
}

export function formatDuration(ms: number): string {
  const total = ms > 0 ? Math.max(1, Math.round(ms / 1000)) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${m}:${pad(s)}`;
}

export function formatPercent(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const num = (n * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return `${num} %`;
}

export function formatCpm(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}

export function formatInt(n: number): string {
  return n.toLocaleString("fr-FR");
}
