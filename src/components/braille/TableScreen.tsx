import { chartFor } from "@/lib/braille/chart";
import { pointList, pointsLabel } from "@/lib/braille/dots";
import type { BrailleTable } from "@/lib/braille/types";
import { DotGrid } from "./DotGrid";

export function TableScreen({ table, onBack }: { table: BrailleTable; onBack: () => void }) {
  const byChar = new Map(table.entries.map((entry) => [entry.char, entry]));
  const sections = chartFor(table.entries);

  return (
    <div>
      <button
        type="button"
        title="Revenir aux options de la session."
        onClick={onBack}
        className="btn min-h-9 rounded-md px-2.5 text-lg"
      >
        Retour aux options
      </button>
      <h1 className="title mt-3 font-serif text-7xl leading-none">{table.name}</h1>
      <p className="mt-3 max-w-prose text-lg leading-relaxed text-muted">{table.description}</p>
      <p className="mt-2 max-w-prose text-lg leading-relaxed text-muted">
        Les majuscules de A à Z reprennent la minuscule avec le point 7. La grille ne les répète
        pas. Elle ne montre que les signes présents dans la table.
      </p>
      <div className="mt-8 flex flex-col gap-6">
        {sections.map((section) => (
          <section key={section.label}>
            <h2 className="mb-2 text-base font-medium tracking-wide text-muted uppercase">
              {section.label}
            </h2>
            <div className="overflow-x-auto">
              <div className="grid min-w-[28rem] grid-cols-10 gap-0.5 sm:gap-1">
                {section.rows.flat().map((char, index) => {
                  const entry = char ? byChar.get(char) : undefined;
                  if (char && entry) {
                    return (
                      <div
                        key={`${section.label}-${index}`}
                        title={`${char}, ${pointsLabel(entry.mask)}`}
                        className="flex min-w-0 flex-col items-center gap-1 rounded-md border border-border bg-surface py-1"
                      >
                        <DotGrid dots={pointList(entry.mask)} compact />
                        <span className="font-serif text-lg leading-none">{char}</span>
                      </div>
                    );
                  }
                  return <span key={`${section.label}-vide-${index}`} aria-hidden="true" />;
                })}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
