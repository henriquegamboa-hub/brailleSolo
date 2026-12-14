import { DOT_GRID, hasDot, pointList, pointsLabel } from "@/lib/braille/dots";
import { cx } from "./cx";

export function BrailleCell({
  mask,
  size = "sm",
  label,
  className,
  testId,
}: {
  mask: number;
  size?: "sm" | "lg";
  /** Texte sous les points. Chaîne vide réserve la ligne. Absent : pas de légende. */
  label?: string;
  className?: string;
  testId?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label ? `${label}, ${pointsLabel(mask)}` : pointsLabel(mask)}
      data-testid={testId}
      data-dots={pointList(mask).join("-")}
      className={cx("chord-cell", size === "lg" && "lg", className)}
    >
      <span className="chord-cell-grid">
        {DOT_GRID.map((dot) => (
          <span key={dot} data-dot={dot} className={hasDot(mask, dot) ? "chord-pip on" : "chord-pip"} />
        ))}
      </span>
      {label !== undefined ? <span className="chord-cell-label">{label}</span> : null}
    </span>
  );
}
