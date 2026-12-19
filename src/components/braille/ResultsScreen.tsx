import {
  displayChar,
  formatCpm,
  formatDuration,
  formatInt,
  formatPercent,
} from "@/lib/braille/format";
import { LEVELS, LEVEL_PASS, isLevelPassed, levelById } from "@/lib/braille/levels";
import { summarize } from "@/lib/braille/session";
import type { LevelPass, SessionState } from "@/lib/braille/types";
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
  passes,
  onRetry,
  onNew,
  onNext,
}: {
  session: SessionState;
  passes: LevelPass[];
  onRetry: () => void;
  onNew: () => void;
  onNext: () => void;
}) {
  const stats = summarize(session);
  const write = session.config.mode === "write";
  const block = session.config.behavior === "block";
  const review = rows(session);
  const shown = review.slice(0, 8);
  const level = session.config.track === "levels" ? levelById(session.config.levelId) : undefined;
  const levelIndex = level ? LEVELS.findIndex((item) => item.id === level.id) : -1;
  const nextLevel = levelIndex >= 0 ? LEVELS[levelIndex + 1] : undefined;
  const levelPassed = stats.accuracy >= LEVEL_PASS;
  const nextOpen =
    Boolean(nextLevel) &&
    (levelPassed || (level ? isLevelPassed(level.id, session.config.mode, passes) : false));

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
        {level ? (
          <p className="mt-2 text-lg text-ink">
            {levelPassed
              ? nextLevel
                ? `${level.title} est réussi. ${nextLevel.title} s'ouvre.`
                : `${level.title} est réussi. C'est le dernier niveau.`
              : `${level.title} : cette session est sous 90 %.`}
          </p>
        ) : null}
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
        <Stat
          label="Temps d'ajustement"
          value={formatDuration(stats.adjustMs)}
          title="Temps passé à réessayer après une erreur, ou à rectifier après un retour arrière."
          wide
        />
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
        {level && nextLevel ? (
          <button
            type="button"
            title={
              nextOpen
                ? `Lancer ${nextLevel.title}.`
                : "Réussir ce niveau à 90 % pour ouvrir le suivant."
            }
            onClick={onNext}
            disabled={!nextOpen}
            className="btn min-h-12 rounded-md text-xl font-semibold sm:col-span-2"
          >
            Niveau suivant
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  wide,
  title,
}: {
  label: string;
  value: string;
  wide?: boolean;
  title?: string;
}) {
  return (
    <div
      title={title}
      className={cx("rounded-md border border-line bg-paper px-3 py-3", wide && "col-span-2")}
    >
      <dt className="text-base text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
