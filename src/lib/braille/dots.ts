/** Ordre visuel : colonne gauche (1 2 3 7) puis droite, lu en lignes. */
export const DOT_GRID = [1, 4, 2, 5, 3, 6, 7, 8] as const;

export function hasDot(mask: number, dot: number): boolean {
  return (mask & (1 << (dot - 1))) !== 0;
}

export function maskFromDots(dots: number[]): number {
  let mask = 0;
  for (const dot of dots) {
    if (dot >= 1 && dot <= 8) mask |= 1 << (dot - 1);
  }
  return mask;
}

export function pointList(mask: number): number[] {
  const pts: number[] = [];
  for (let d = 1; d <= 8; d++) if (hasDot(mask, d)) pts.push(d);
  return pts;
}

export function pointsLabel(mask: number): string {
  const pts = pointList(mask);
  return pts.length === 0 ? "Aucun point" : `Points ${pts.join(" ")}`;
}

/** Numéros des points présents, du 1 au 8, séparés par un trait. */
export function pointsCode(mask: number): string {
  const pts = pointList(mask);
  return pts.length === 0 ? "—" : pts.join("-");
}
