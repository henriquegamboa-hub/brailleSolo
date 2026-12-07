import { DOT_GRID, hasDot, pointsLabel } from "@/lib/braille/dots";
import { cx } from "./cx";

type Size = "sm" | "lg";

const DOT: Record<Size, string> = {
  sm: "size-5",
  lg: "size-10 sm:size-12",
};

const GAP: Record<Size, string> = {
  sm: "gap-x-1.5 gap-y-1",
  lg: "gap-x-5 gap-y-2",
};

export function BrailleCell({
  mask,
  size = "lg",
  className,
}: {
  mask: number;
  size?: Size;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={pointsLabel(mask)}
      className={cx("grid grid-cols-2", GAP[size], className)}
    >
      {DOT_GRID.map((dot) => {
        const on = hasDot(mask, dot);
        return (
          <span
            key={dot}
            className={cx(
              "grid place-items-center rounded-full",
              DOT[size],
              on ? "bg-dot text-on-dot" : "bg-dot-off text-muted",
            )}
          >
            {size === "lg" ? <span className="text-xs font-semibold leading-none">{dot}</span> : null}
          </span>
        );
      })}
    </div>
  );
}
