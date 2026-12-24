import { DOT_GRID, hasDot, pointsLabel } from "@/lib/braille/dots";
import { cx } from "./cx";

export function BrailleCell({
  mask,
  size = "sm",
  label,
}: {
  mask: number;
  size?: "sm" | "lg";
  /** Texte sous les points. Chaîne vide réserve la ligne. Absent : pas de légende. */
  label?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label ? `${label}, ${pointsLabel(mask)}` : pointsLabel(mask)}
      className={cx("chord-cell", size === "lg" && "lg")}
    >
      <span className="chord-cell-grid">
        {DOT_GRID.map((dot) => (
          <span key={dot} className={hasDot(mask, dot) ? "chord-pip on" : "chord-pip"} />
        ))}
      </span>
      {label !== undefined ? <span className="chord-cell-label">{label}</span> : null}
    </span>
  );
}
