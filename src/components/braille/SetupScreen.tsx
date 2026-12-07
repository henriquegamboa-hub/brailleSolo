import { previewImport, startIssue } from "@/lib/braille/build";
import { formatCpm, formatDuration, formatInt, formatPercent } from "@/lib/braille/format";
import { getTable, TABLES } from "@/lib/braille/tables";
import type { CharGroup, HistoryEntry, SessionConfig } from "@/lib/braille/types";
import { cx } from "./cx";

const GROUPS: { id: CharGroup; label: string }[] = [
  { id: "lower", label: "Minuscules" },
  { id: "upper", label: "Majuscules" },
  { id: "accent", label: "Accents" },
  { id: "digit", label: "Chiffres" },
  { id: "punct", label: "Ponctuation" },
  { id: "symbol", label: "Étendus" },
];

function Choice<T extends string | number>({
  legend,
  value,
  onChange,
  options,
  columns,
}: {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; hint?: string }[];
  columns?: string;
}) {
  const cols =
    columns ?? (options.length === 2 ? "grid-cols-2" : options.length === 3 ? "grid-cols-3" : "grid-cols-1");
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className={cx("grid gap-2", cols)}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(option.value)}
              className={cx(
                "min-h-11 rounded-md border px-3 py-2.5 text-left",
                on ? "border-brass bg-brass text-brass-ink" : "border-line bg-canvas text-ink",
              )}
            >
              <span className="block text-sm font-semibold">{option.label}</span>
              {option.hint ? (
                <span className={cx("mt-1 block text-xs leading-snug", on ? "opacity-80" : "text-muted")}>
                  {option.hint}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SetupScreen({
  config,
  history,
  onChange,
  onStart,
  onTable,
  onClearHistory,
}: {
  config: SessionConfig;
  history: HistoryEntry[];
  onChange: (patch: Partial<SessionConfig>) => void;
  onStart: () => void;
  onTable: () => void;
  onClearHistory: () => void;
}) {
  const table = getTable(config.tableId);
  const issue = startIssue(config, table);
  const imported = config.source === "import" ? previewImport(config.importText, table) : null;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-serif text-4xl leading-none">S'entraîner</h1>
        <p className="mt-3 max-w-prose text-base leading-relaxed text-muted">
          Écriture, lecture, ou entraînement libre dans les deux sens. La table active est Igel.
        </p>
      </div>

      <div className="flex flex-col gap-6 rounded-lg border border-line bg-paper p-4 sm:p-5">
        <Choice
          legend="Mode"
          value={config.mode}
          onChange={(mode) => onChange({ mode })}
          options={[
            { value: "write", label: "Écriture", hint: "Lettre affichée, vous braillez." },
            { value: "read", label: "Lecture", hint: "Cellule affichée, vous nommez le signe." },
            { value: "train", label: "Entraînement", hint: "Signe et cellule, sans score." },
          ]}
          columns="grid-cols-1 sm:grid-cols-3"
        />

        {config.mode !== "train" ? (
          <>
        <Choice
          legend="Contenu"
          value={config.content}
          onChange={(content) => onChange({ content })}
          options={[
            { value: "chars", label: "Caractères", hint: "Signes isolés." },
            { value: "text", label: "Texte", hint: "Phrase, espaces compris." },
          ]}
        />

        <Choice
          legend="Source"
          value={config.source}
          onChange={(source) => onChange({ source })}
          options={[
            { value: "random", label: "Aléatoire" },
            { value: "import", label: "Importé" },
          ]}
        />

        {config.source === "random" && config.content === "chars" ? (
          <div className="flex flex-col gap-4">
            <Choice
              legend="Longueur"
              value={config.charCount}
              onChange={(charCount) => onChange({ charCount })}
              options={[
                { value: 10, label: "10" },
                { value: 20, label: "20" },
                { value: 40, label: "40" },
              ]}
            />
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Familles</legend>
              <div className="flex flex-wrap gap-2">
                {GROUPS.map((group) => {
                  const on = config.groups.includes(group.id);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const groups = on
                          ? config.groups.filter((id) => id !== group.id)
                          : [...config.groups, group.id];
                        onChange({ groups });
                      }}
                      className={cx(
                        "min-h-11 rounded-full border px-3 text-sm",
                        on ? "border-ink bg-ink text-canvas" : "border-line bg-canvas text-ink",
                      )}
                    >
                      {group.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        ) : null}

        {config.source === "random" && config.content === "text" ? (
          <Choice
            legend="Longueur du texte"
            value={config.textLength}
            onChange={(textLength) => onChange({ textLength })}
            options={[
              { value: "short", label: "Court" },
              { value: "medium", label: "Moyen" },
              { value: "long", label: "Long" },
            ]}
          />
        ) : null}

        {config.source === "import" ? (
          <div>
            <label htmlFor="import-text" className="mb-2 block text-sm font-medium">
              Texte collé
            </label>
            <textarea
              id="import-text"
              value={config.importText}
              maxLength={4000}
              rows={5}
              placeholder="Collez un texte français…"
              onChange={(event) => onChange({ importText: event.target.value })}
              className="w-full resize-y rounded-md border border-line bg-canvas px-3 py-3 text-base text-ink placeholder:text-muted"
            />
            {imported && imported.count > 0 ? (
              <p className="mt-2 text-sm text-ink">
                {formatInt(imported.count)} signe{imported.count > 1 ? "s" : ""} seront proposés.
              </p>
            ) : null}
            {imported && imported.dropped.length > 0 ? (
              <p className="mt-1 text-sm text-muted">
                Ignorés : {imported.dropped.slice(0, 12).map((ch) => (ch === " " ? "espace" : ch)).join(" ")}
                {imported.dropped.length > 12 ? "…" : ""}
              </p>
            ) : null}
          </div>
        ) : null}

          </>
        ) : null}

        <div>
          <label htmlFor="table" className="mb-2 block text-sm font-medium">
            Table braille
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="table"
              value={table.id}
              onChange={(event) => onChange({ tableId: event.target.value })}
              className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-base text-ink"
            >
              {TABLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onTable}
              className="min-h-11 shrink-0 rounded-md border border-line bg-canvas px-4 text-sm font-medium"
            >
              Voir la table
            </button>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">{table.description}</p>
        </div>

        {config.mode !== "train" ? (
          <>
        <Choice
          legend="Erreurs"
          value={config.behavior}
          onChange={(behavior) => onChange({ behavior })}
          options={[
            { value: "block", label: "Bloquant", hint: "On n'avance qu'avec la bonne cellule." },
            { value: "correct", label: "Correction", hint: "On avance, retour arrière pour rectifier." },
          ]}
        />

        <button
          type="button"
          role="switch"
          aria-checked={config.warn}
          onClick={() => onChange({ warn: !config.warn })}
          className="flex min-h-11 items-center justify-between gap-4 rounded-md border border-line bg-canvas px-3 py-3 text-left"
        >
          <span>
            <span className="block text-sm font-medium">Avertissement d'erreur</span>
            <span className="mt-1 block text-xs leading-snug text-muted">
              {config.warn
                ? "Rouge immédiat, et la bonne réponse s'affiche."
                : "Aucune indication. En mode bloquant : « réessayez », sans la solution."}
            </span>
          </span>
          <span
            className={cx(
              "relative h-7 w-12 shrink-0 rounded-full p-0.5",
              config.warn ? "bg-brass" : "bg-line",
            )}
            aria-hidden="true"
          >
            <span
              className={cx(
                "block size-6 rounded-full transition-transform",
                config.warn ? "translate-x-5 bg-brass-ink" : "bg-ink",
              )}
            />
          </span>
        </button>
          </>
        ) : null}

        <p className="text-sm leading-relaxed text-muted">
          {config.mode === "train"
            ? "Standard : un caractère, le code braille s'affiche. Braille : A S D F J K L ; composent la cellule, le caractère s'affiche."
            : config.mode === "write"
              ? "Clavier braille : A S D F J K L ; allument les points 7 3 2 1 4 5 6 8. Entrée valide la cellule, Espace envoie un espace, Retour arrière efface."
              : "Tapez le caractère au clavier, puis Entrée. Espace saisit l'espace. Retour arrière corrige."}
        </p>

        <div>
          <button
            type="button"
            onClick={onStart}
            disabled={config.mode !== "train" && issue !== null}
            className="min-h-12 w-full rounded-md bg-brass text-base font-semibold text-brass-ink"
          >
            {config.mode === "train" ? "Ouvrir" : "Commencer"}
          </button>
          {config.mode !== "train" && issue ? <p className="mt-2 text-sm text-muted">{issue}</p> : null}
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl">Sessions</h2>
          {history.length > 0 ? (
            <button type="button" onClick={onClearHistory} className="text-sm text-muted">
              Effacer
            </button>
          ) : null}
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-muted">Aucune session enregistrée sur cet appareil.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {history.map((entry) => (
              <li key={entry.id} className="rounded-md border border-line bg-paper px-3 py-3">
                <p className="text-sm font-medium">
                  {entry.mode === "write" ? "Écriture" : entry.mode === "read" ? "Lecture" : "Entraînement"}
                  {" · "}
                  {entry.content === "chars" ? "caractères" : "texte"}
                  {" · "}
                  {formatPercent(entry.accuracy)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {formatDuration(entry.elapsedMs)} · {formatCpm(entry.cpm)} car./min ·{" "}
                  {formatInt(entry.characters)} signes
                </p>
                <p className="mt-1 text-xs text-muted">
                  {new Date(entry.at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}
                  {" · "}
                  {entry.behavior === "block" ? "Bloquant" : "Correction"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
