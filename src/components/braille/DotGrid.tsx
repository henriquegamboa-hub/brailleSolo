import { cx } from "./cx";

/** Points compacts, comme la grille d'accords de vis-à-vis. */
export function DotGrid({ dots }: { dots: number[] }) {
  const on = new Set(dots);
  return (
    <span className="grid grid-cols-2 gap-px" aria-hidden="true">
      {[1, 4, 2, 5, 3, 6, 7, 8].map((dot) => (
        <span
          key={dot}
          className={cx(
            "size-1.5 rounded-full border",
            on.has(dot) ? "border-accent bg-accent" : "border-dot bg-transparent",
          )}
        />
      ))}
    </span>
  );
}
