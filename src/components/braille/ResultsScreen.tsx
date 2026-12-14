import {
  displayChar,
  formatCpm,
  formatDuration,
  formatInt,
  formatPercent,
} from "@/lib/braille/format";
import { summarize } from "@/lib/braille/session";
import type { SessionState } from "@/lib/braille/types";
import { BrailleCell } from "./BrailleCell";
import { cx } from "./cx";

type Row = {
  key: string;
  char: string;
  mask: number;
  givenMask: number | null;
  givenText: string | null;
  missing: boolean;
};

function rows(session: SessionState): Row[] {
  if (session.config.behavior === "block") {
    return session.misses.map((miss, i) => {
      const item = session.items[miss.index];
      return {
        key: `${miss.index}-${i}`,
        char: item?.char ?? "",
        mask: item?.mask ?? 0,
        givenMask: miss.givenMask,
        givenText: miss.givenText,
        missing: false,
      };
    });
  }
  return session.items.flatMap((item, index) => {
    const answer = session.answers[index];
    if (answer?.correct) return [];
    return [
      {
        key: String(index),
        char: item.char,
        mask: item.mask,
        givenMask: answer?.givenMask ?? null,
        givenText: answer?.givenText ?? null,
        missing: !answer,
      },
    ];
  });
}

export function ResultsScreen({
  session,
  onRetry,
  onNew,
}: {
  session: SessionState;
  onRetry: () => void;
  onNew: () => void;
}) {
  const stats = summarize(session);
  const write = session.config.mode === "write";
  const block = session.config.behavior === "block";
  const review = rows(session);
  const shown = review.slice(0, 8);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-lg text-muted">Session terminée</p>
        <p
          className={cx(
            "mt-2 font-serif text-8xl leading-none tabular-nums",
            stats.accuracy >= 0.9 ? "text-ok" : stats.accuracy < 0.6 ? "text-danger" : "text-ink",
          )}
        >
          {formatPercent(stats.accuracy)}
        </p>
        <p className="mt-2 text-lg text-muted">
          Précision · {write ? "écriture" : "lecture"} · {block ? "bloquant" : "correction"}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Temps" value={formatDuration(stats.elapsedMs)} />
        <Stat label="Signes" value={formatInt(stats.characters)} />
        <Stat label="Vitesse" value={`${formatCpm(stats.cpm)} / min`} />
        <Stat label="Justes" value={formatInt(stats.correctCount)} />
        {block ? (
          <Stat label="Essais erronés" value={formatInt(stats.wrongAttempts)} wide />
        ) : (
          <>
            <Stat label="Retours arrière" value={formatInt(stats.corrections)} />
            <Stat label="Erreurs restantes" value={formatInt(stats.remainingErrors)} />
          </>
        )}
      </dl>

      <section>
        <h2 className="title font-serif text-5xl">{block ? "Tentatives ratées" : "À revoir"}</h2>
        {review.length === 0 ? (
          <p className="mt-2 text-lg text-muted">Aucune erreur. Série nette.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {shown.map((row) => (
              <li
                key={row.key}
                className="flex items-center gap-3 rounded-md border border-line bg-paper px-3 py-2"
              >
                <span className="w-12 shrink-0 text-center font-serif text-4xl leading-none">
                  {displayChar(row.char)}
                </span>
                <BrailleCell mask={row.mask} size="sm" />
                <span className="min-w-0 text-lg text-muted">
                  {row.missing
                    ? "non saisi"
                    : write
                      ? "votre cellule"
                      : `saisi : ${row.givenText ? displayChar(row.givenText) : "vide"}`}
                </span>
                {write && row.givenMask !== null ? (
                  <BrailleCell mask={row.givenMask} size="sm" />
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {review.length > shown.length ? (
          <p className="mt-2 text-lg text-muted">
            et {formatInt(review.length - shown.length)} autre
            {review.length - shown.length > 1 ? "s" : ""}
          </p>
        ) : null}
      </section>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          title="Rejouer la même série, depuis le début."
          onClick={onRetry}
          className="btn min-h-12 rounded-md text-xl font-semibold"
        >
          Refaire
        </button>
        <button
          type="button"
          title="Revenir aux options pour en changer."
          onClick={onNew}
          className="btn min-h-12 rounded-md text-xl font-medium"
        >
          Nouvelle session
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cx("rounded-md border border-line bg-paper px-3 py-3", wide && "col-span-2")}>
      <dt className="text-base text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
