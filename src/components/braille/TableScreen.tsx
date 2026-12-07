import { pointsLabel } from "@/lib/braille/dots";
import { displayChar } from "@/lib/braille/format";
import type { BrailleTable, CharGroup } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";

const ORDER: { id: CharGroup; label: string }[] = [
  { id: "lower", label: "Minuscules" },
  { id: "upper", label: "Majuscules" },
  { id: "accent", label: "Accents français" },
  { id: "digit", label: "Chiffres" },
  { id: "punct", label: "Ponctuation" },
  { id: "symbol", label: "Signes étendus" },
  { id: "space", label: "Espace" },
];

export function TableScreen({ table, onBack }: { table: BrailleTable; onBack: () => void }) {
  return (
    <div>
      <button type="button" onClick={onBack} className="text-sm text-muted">
        Retour aux options
      </button>
      <h1 className="mt-3 font-serif text-4xl leading-none">{table.name}</h1>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{table.description}</p>
      <div className="mt-8 flex flex-col gap-8">
        {ORDER.map((group) => {
          const entries = table.entries.filter((entry) => entry.group === group.id);
          if (entries.length === 0) return null;
          return (
            <section key={group.id}>
              <h2 className="mb-3 text-sm font-semibold">{group.label}</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {entries.map((entry) => (
                  <li
                    key={entry.char}
                    className="flex items-center gap-3 rounded-md border border-line bg-paper px-3 py-2"
                  >
                    <BrailleCell mask={entry.mask} size="sm" />
                    <span className="min-w-0">
                      <span className="block font-serif text-2xl leading-none">{displayChar(entry.char)}</span>
                      <span className="mt-1 block truncate text-xs text-muted">{pointsLabel(entry.mask)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
