import { cx } from "./cx";

/** Points compacts, comme la grille d'accords de vis-à-vis. */
export function DotGrid({
  dots,
  large = false,
  compact = false,
}: {
  dots: number[] | null;
  large?: boolean;
  compact?: boolean;
}) {
  const on = new Set(dots ?? []);
  return (
    <span
      className={
        large ? "grid grid-cols-2 gap-1" : compact ? "grid grid-cols-2 gap-px" : "grid grid-cols-2 gap-0.5"
      }
      aria-hidden="true"
    >
      {[1, 4, 2, 5, 3, 6, 7, 8].map((dot) => (
        <span
          key={dot}
          className={cx(
            large ? "size-2" : compact ? "size-1.5" : "size-2",
            "rounded-full border",
            on.has(dot) ? "border-accent bg-accent" : "border-dot bg-transparent",
          )}
        />
      ))}
    </span>
  );
}
