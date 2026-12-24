import { cx } from "./cx";

export function ToggleSwitch({
  title,
  checked,
  onToggle,
  label,
  hint,
}: {
  title: string;
  checked: boolean;
  onToggle: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      title={title}
      aria-checked={checked}
      onClick={onToggle}
      className="btn flex min-h-11 items-center justify-between gap-4 rounded-md px-3 py-3 text-left"
    >
      <span>
        <span className="block text-lg font-medium">{label}</span>
        <span className="mt-1 block text-base leading-snug text-white/80">{hint}</span>
      </span>
      <span
        className={cx(
          "relative h-7 w-12 shrink-0 rounded-full p-0.5",
          checked ? "bg-white/25" : "bg-black/40",
        )}
        aria-hidden="true"
      >
        <span
          className={cx(
            "block size-6 rounded-full transition-transform",
            checked ? "translate-x-5 bg-white" : "bg-white/55",
          )}
        />
      </span>
    </button>
  );
}
