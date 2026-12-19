import { useState } from "react";
import { formatCpm, formatDuration, formatInt, formatPercent } from "@/lib/braille/format";
import { historyStats, type HistoryStats } from "@/lib/braille/storage";
import type { HistoryEntry, PracticeMode } from "@/lib/braille/types";

const SCORED: { id: PracticeMode; label: string; clear: string }[] = [
  { id: "write", label: "Écriture", clear: "Effacer l'écriture" },
  { id: "read", label: "Lecture", clear: "Effacer la lecture" },
];

export function SessionsScreen({
  history,
  onClear,
}: {
  history: HistoryEntry[];
  onClear: (mode?: PracticeMode) => void;
}) {
  const [pending, setPending] = useState<PracticeMode | "all" | null>(null);
  const global = historyStats(history);
  const extra = history.some((entry) => entry.mode === "train");
  const modes = extra
    ? [...SCORED, { id: "train" as const, label: "Entraînement", clear: "Effacer l'entraînement" }]
    : SCORED;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="title font-serif text-7xl leading-none">Sessions</h1>
        <p className="mt-3 max-w-prose text-xl leading-relaxed text-muted">
          Totaux gardés sur cet appareil. Effacer retire les scores, et les niveaux réussis du même
          mode.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="title font-serif text-5xl">Tout</h2>
          {pending === "all" ? (
            <Confirm
              label="Effacer toutes les sessions ?"
              yesTitle="Supprimer tous les scores et tous les niveaux réussis."
              onYes={() => {
                setPending(null);
                onClear();
              }}
              onNo={() => setPending(null)}
            />
          ) : (
            <button
              type="button"
              title="Supprimer tous les scores gardés sur cet appareil."
              onClick={() => setPending("all")}
              disabled={history.length === 0}
              className="btn min-h-9 rounded-md px-2.5 text-lg"
            >
              Tout effacer
            </button>
          )}
        </div>
        <Stats stats={global} />
      </section>

      {modes.map((mode) => {
        const entries = history.filter((entry) => entry.mode === mode.id);
        const asking = pending === mode.id;
        return (
          <section key={mode.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="title font-serif text-5xl">{mode.label}</h2>
              {asking ? (
                <Confirm
                  label={`${mode.clear} ?`}
                  yesTitle={`Supprimer les scores de ${mode.label.toLowerCase()}, et les niveaux réussis de ce mode.`}
                  onYes={() => {
                    setPending(null);
                    onClear(mode.id);
                  }}
                  onNo={() => setPending(null)}
                />
              ) : (
                <button
                  type="button"
                  title={`Supprimer les scores de ${mode.label.toLowerCase()}.`}
                  onClick={() => setPending(mode.id)}
                  disabled={entries.length === 0}
                  className="btn min-h-9 rounded-md px-2.5 text-lg"
                >
                  {mode.clear}
                </button>
              )}
            </div>
            <Stats stats={historyStats(entries)} />
          </section>
        );
      })}
    </div>
  );
}

function Confirm({
  label,
  yesTitle,
  onYes,
  onNo,
}: {
  label: string;
  yesTitle: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="flex items-center gap-2 text-lg">
      <span>{label}</span>
      <button
        type="button"
        title={yesTitle}
        onClick={onYes}
        className="btn min-h-9 rounded-md px-2.5 text-lg font-semibold"
      >
        Oui
      </button>
      <button
        type="button"
        title="Garder ces sessions."
        onClick={onNo}
        className="btn min-h-9 rounded-md px-2.5 text-lg"
      >
        Non
      </button>
    </div>
  );
}

function Stats({ stats }: { stats: HistoryStats }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      <Stat label="Sessions" value={formatInt(stats.sessions)} />
      <Stat label="Signes" value={formatInt(stats.characters)} />
      <Stat label="Temps" value={formatDuration(stats.elapsedMs)} />
      <Stat label="Précision" value={formatPercent(stats.accuracy)} />
      <Stat label="Vitesse" value={`${formatCpm(stats.cpm)} / min`} />
      <Stat
        label="Temps d'ajustement"
        value={formatDuration(stats.adjustMs)}
        title="Temps passé à réessayer après une erreur, ou à rectifier après un retour arrière."
      />
    </dl>
  );
}

function Stat({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div title={title} className="rounded-md border border-line bg-paper px-3 py-3">
      <dt className="text-base text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
