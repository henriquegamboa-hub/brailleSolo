import { hasDot } from "@/lib/braille/dots";
import { KEY_BINDINGS } from "@/lib/braille/keyboard";
import { cx } from "./cx";

export function DotKeyboard({ mask, onToggle }: { mask: number; onToggle: (dot: number) => void }) {
  return (
    <div>
      <div className="grid grid-cols-4 gap-2">
        {KEY_BINDINGS.map((binding) => {
          const on = hasDot(mask, binding.dot);
          return (
            <button
              key={binding.code}
              type="button"
              tabIndex={-1}
              aria-pressed={on}
              aria-label={`Point ${binding.dot}, touche ${binding.label}`}
              onClick={() => onToggle(binding.dot)}
              className={cx(
                "flex h-12 flex-col items-center justify-center rounded-md border",
                on ? "border-brass bg-brass text-brass-ink" : "border-line bg-paper text-ink",
              )}
            >
              <span className="text-sm font-semibold leading-none">{binding.label}</span>
              <span className={cx("mt-0.5 text-xs leading-none", on ? "opacity-80" : "text-muted")}>
                {binding.dot}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        A S D F J K L ; → 7 3 2 1 4 5 6 8
      </p>
    </div>
  );
}
