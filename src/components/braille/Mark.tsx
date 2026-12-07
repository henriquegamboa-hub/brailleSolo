import { cx } from "./cx";

/** BS en table Igel : B = 1 2 7, S = 2 3 4 7. */
const CELLS = [
  [1, 2, 7],
  [2, 3, 4, 7],
] as const;

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 64" className={cx("h-10 w-11", className)} aria-hidden="true">
      {CELLS.map((lit, cell) =>
        [0, 1, 2, 3].flatMap((row) =>
          [0, 1].map((col) => {
            const dot = col === 0 ? [1, 2, 3, 7][row]! : [4, 5, 6, 8][row]!;
            const on = (lit as readonly number[]).includes(dot);
            return (
              <circle
                key={`${cell}-${dot}`}
                cx={cell * 40 + (col === 0 ? 8 : 24)}
                cy={8 + row * 16}
                r={on ? 5.5 : 3.2}
                className={on ? "fill-brass" : "fill-line"}
              />
            );
          }),
        ),
      )}
    </svg>
  );
}
