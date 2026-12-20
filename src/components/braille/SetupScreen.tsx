import { previewImport, startIssue } from "@/lib/braille/build";
import { ENCODE_MODES, PRESS_TEMPOS, isEncodeMode } from "@/lib/braille/encode";
import { formatInt } from "@/lib/braille/format";
import { LEVELS, isLevelOpen, isLevelPassed, levelById } from "@/lib/braille/levels";
import { getTable, TABLES } from "@/lib/braille/tables";
import type { CharGroup, LevelPass, SessionConfig } from "@/lib/braille/types";
import { cx } from "./cx";

const GROUPS: { id: CharGroup; label: string; title: string }[] = [
  { id: "lower", label: "Minuscules", title: "Inclure les lettres minuscules." },
  { id: "upper", label: "Majuscules", title: "Inclure les majuscules." },
  { id: "accent", label: "Accents", title: "Inclure les lettres accentuées." },
  { id: "digit", label: "Chiffres", title: "Inclure les chiffres." },
  { id: "punct", label: "Ponctuation", title: "Inclure la ponctuation." },
  { id: "symbol", label: "Étendus", title: "Inclure les signes étendus." },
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
  options: { value: T; label: string; hint?: string; title: string }[];
  columns?: string;
}) {
  const cols =
    columns ??
    (options.length === 2 ? "grid-cols-2" : options.length === 3 ? "grid-cols-3" : "grid-cols-1");
  return (
    <fieldset>
      <legend className="mb-2 text-lg font-medium">{legend}</legend>
      <div className={cx("grid gap-2", cols)}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              title={option.title}
              aria-pressed={on}
              onClick={() => onChange(option.value)}
              className="btn min-h-11 rounded-md px-3 py-2.5 text-left"
            >
              <span className="block text-lg font-semibold">{option.label}</span>
              {option.hint ? (
                <span
                  className={cx(
                    "mt-1 block text-base leading-snug",
                    on ? "text-white/80" : "text-muted",
                  )}
                >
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

const READ_COMMIT = [
  {
    value: "auto" as const,
    label: "Automatique",
    hint: "Dès la saisie du signe.",
    title: "Valider dès qu'un signe est saisi.",
  },
  {
    value: "enter" as const,
    label: "Entrée",
    hint: "Appui sur Entrée.",
    title: "Valider le signe avec la touche Entrée.",
  },
];

const WRITE_COMMIT = [
  {
    value: "auto" as const,
    label: "Automatique",
    hint: "Dès la saisie du signe.",
    title: "Valider l'accord dès qu'il est formé.",
  },
  {
    value: "enter" as const,
    label: "Explicite",
    hint: "Appui sur Entrée.",
    title: "Valider l'accord avec la touche Entrée.",
  },
];

export function SetupScreen({
  config,
  passes,
  onChange,
  onStart,
  onTable,
  onManage,
}: {
  config: SessionConfig;
  passes: LevelPass[];
  onChange: (patch: Partial<SessionConfig>) => void;
  onStart: () => void;
  onTable: () => void;
  onManage: () => void;
}) {
  const table = getTable(config.tableId);
  const issue = startIssue(config, table);
  const families = config.content === "text" ? config.textGroups : config.groups;
  const imported = config.source === "import" ? previewImport(config.importText, table) : null;
  const level = levelById(config.levelId);
  const onLevels = config.mode !== "train" && config.track === "levels";
  const locked = onLevels && !isLevelOpen(config.levelId, config.mode, passes);
  const blocked = config.mode !== "train" && (issue !== null || locked);

  return (
    <div className="flex flex-col gap-8">
      <p className="max-w-prose text-xl leading-relaxed text-muted">
        Écriture, lecture, ou entraînement libre dans les deux sens. La table active est Igel.
      </p>

      <div className="flex flex-col gap-6 rounded-lg border border-line bg-paper p-4 sm:p-5">
        <Choice
          legend="Mode"
          value={config.mode}
          onChange={(mode) => onChange({ mode })}
          options={[
            {
              value: "write",
              label: "Écriture",
              hint: "Lettre affichée, vous braillez.",
              title: "Le signe s'affiche. Vous composez sa cellule.",
            },
            {
              value: "read",
              label: "Lecture",
              hint: "Cellule affichée, vous nommez le signe.",
              title: "La cellule s'affiche. Vous nommez le signe.",
            },
            {
              value: "train",
              label: "Entraînement",
              hint: "Signe et cellule, sans score.",
              title: "Signe et cellule, dans les deux sens, sans score.",
            },
          ]}
          columns="grid-cols-1 sm:grid-cols-3"
        />

        <div>
          <button
            type="button"
            title={
              config.mode === "train"
                ? "Ouvrir l'entraînement libre, sans score."
                : "Commencer la session avec ces options."
            }
            onClick={onStart}
            disabled={blocked}
            className="btn min-h-12 w-full rounded-md text-xl font-semibold"
          >
            {config.mode === "train" ? "Ouvrir" : "Commencer"}
          </button>
          {config.mode !== "train" && issue ? (
            <p className="mt-2 text-lg text-muted">{issue}</p>
          ) : null}
          {config.mode !== "train" && !issue && locked ? (
            <p className="mt-2 text-lg text-muted">
              Ce niveau est encore fermé. Le précédent demande 90 %.
            </p>
          ) : null}
        </div>

        {config.mode !== "train" ? (
          <Choice
            legend="Progression"
            value={config.track}
            onChange={(track) => onChange({ track })}
            options={[
              {
                value: "free",
                label: "Libre",
                hint: "Familles, longueur, texte collé.",
                title: "Choisir le contenu soi-même.",
              },
              {
                value: "levels",
                label: "Niveaux",
                hint: "Du a–j jusqu'aux phrases.",
                title: "Suivre le parcours, un niveau après l'autre.",
              },
            ]}
          />
        ) : null}

        {onLevels ? (
          <div>
            <label htmlFor="level" className="mb-2 block text-lg font-medium">
              Niveau
            </label>
            <select
              id="level"
              title="Choisir un niveau ouvert. Un niveau fermé attend 90 % au précédent."
              value={config.levelId}
              onChange={(event) => {
                const item = levelById(event.target.value);
                if (!item || !isLevelOpen(item.id, config.mode, passes)) return;
                onChange({
                  levelId: item.id,
                  content: item.content,
                  textLength: item.textLength,
                });
              }}
              className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-xl text-ink"
            >
              {LEVELS.map((item) => {
                const open = isLevelOpen(item.id, config.mode, passes);
                const passed = isLevelPassed(item.id, config.mode, passes);
                const state = passed ? "Réussi" : open ? "Ouvert" : "Fermé";
                return (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={!open}
                    title={
                      open ? item.hint : "Réussir le niveau précédent à 90 % pour ouvrir celui-ci."
                    }
                  >
                    {item.title} — {state}
                  </option>
                );
              })}
            </select>
            {level ? <p className="mt-2 text-lg leading-relaxed text-muted">{level.hint}</p> : null}
          </div>
        ) : null}

        {config.mode === "read" ? (
          <>
            <Choice
              legend="Affichage"
              value={config.readView}
              onChange={(readView) => onChange({ readView })}
              options={[
                {
                  value: "dots",
                  label: "Points",
                  hint: "La cellule braille.",
                  title: "Afficher les points de la cellule.",
                },
                {
                  value: "codes",
                  label: "Codes",
                  hint: "Par exemple 1-2-4.",
                  title: "Afficher les numéros des points, séparés par un trait.",
                },
                {
                  value: "both",
                  label: "Les deux",
                  hint: "Cellule et codes.",
                  title: "Afficher la cellule et les numéros des points.",
                },
              ]}
              columns="grid-cols-1 sm:grid-cols-3"
            />
            <Choice
              legend="Validation"
              value={config.readCommit}
              onChange={(readCommit) => onChange({ readCommit })}
              options={READ_COMMIT}
            />
          </>
        ) : (
          <>
            <label className="flex flex-col gap-2">
              <span className="text-lg font-medium">Écriture braille</span>
              <select
                title="Façon de former un accord. Le choix reste fixe pendant la session."
                value={config.encode}
                onChange={(event) => {
                  const encode = event.target.value;
                  if (!isEncodeMode(encode)) return;
                  onChange({ encode, encodeTouched: true });
                }}
                className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-xl text-ink"
              >
                {ENCODE_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </select>
            </label>
            {config.encode === "press" ? (
              <Choice
                legend="Tempo d'appui"
                value={config.tempo}
                onChange={(tempo) => onChange({ tempo })}
                options={PRESS_TEMPOS.map((entry) => ({
                  value: entry.ms,
                  label: entry.label,
                  title: `Tempo d'appui : ${entry.label}.`,
                }))}
                columns="grid-cols-2 sm:grid-cols-4"
              />
            ) : null}
            {config.mode === "write" ? (
              <Choice
                legend="Validation"
                value={config.writeCommit}
                onChange={(writeCommit) => onChange({ writeCommit })}
                options={WRITE_COMMIT}
              />
            ) : null}
          </>
        )}

        {config.mode !== "train" && !onLevels ? (
          <>
            <Choice
              legend="Contenu"
              value={config.content}
              onChange={(content) => onChange({ content })}
              options={[
                {
                  value: "chars",
                  label: "Caractères",
                  hint: "Signes isolés.",
                  title: "Proposer des signes isolés, un par un.",
                },
                {
                  value: "text",
                  label: "Texte",
                  hint: "Phrase, espaces compris.",
                  title: "Proposer une phrase, espaces compris.",
                },
              ]}
            />

            <Choice
              legend="Source"
              value={config.source}
              onChange={(source) => onChange({ source })}
              options={[
                {
                  value: "random",
                  label: "Aléatoire",
                  title: "Piocher dans la table, selon les familles cochées.",
                },
                {
                  value: "import",
                  label: "Importé",
                  title: "Découper le texte collé en signes de la table.",
                },
              ]}
            />

            {config.source === "random" && config.content === "chars" ? (
              <Choice
                legend="Longueur"
                value={config.charCount}
                onChange={(charCount) => onChange({ charCount })}
                options={[
                  { value: 10, label: "10", title: "Dix signes dans la session." },
                  { value: 20, label: "20", title: "Vingt signes dans la session." },
                  { value: 40, label: "40", title: "Quarante signes dans la session." },
                ]}
              />
            ) : null}

            {config.source === "random" && config.content === "text" ? (
              <Choice
                legend="Longueur du texte"
                value={config.textLength}
                onChange={(textLength) => onChange({ textLength })}
                options={[
                  { value: "short", label: "Court", title: "Environ 50 signes." },
                  { value: "medium", label: "Moyen", title: "Environ 110 signes." },
                  { value: "long", label: "Long", title: "Environ 220 signes." },
                ]}
              />
            ) : null}

            {config.source === "random" ? (
              <fieldset>
                <legend className="mb-2 text-lg font-medium">
                  {config.content === "text" ? "Familles du texte" : "Familles"}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {GROUPS.map((group) => {
                    const on = families.includes(group.id);
                    return (
                      <button
                        key={group.id}
                        type="button"
                        title={group.title}
                        aria-pressed={on}
                        onClick={() => {
                          const next = on
                            ? families.filter((id) => id !== group.id)
                            : [...families, group.id];
                          onChange(
                            config.content === "text" ? { textGroups: next } : { groups: next },
                          );
                        }}
                        className="btn min-h-11 rounded-full px-3 text-lg"
                      >
                        {group.label}
                      </button>
                    );
                  })}
                </div>
                {config.content === "text" ? (
                  <p className="mt-2 text-lg text-muted">L'espace reste dans la phrase.</p>
                ) : null}
              </fieldset>
            ) : null}

            {config.source === "import" ? (
              <div>
                <label htmlFor="import-text" className="mb-2 block text-lg font-medium">
                  Texte collé
                </label>
                <textarea
                  id="import-text"
                  title="Texte à découper en signes de la table."
                  value={config.importText}
                  maxLength={4000}
                  rows={5}
                  placeholder="Collez un texte français…"
                  onChange={(event) => onChange({ importText: event.target.value })}
                  className="w-full resize-y rounded-md border border-line bg-canvas px-3 py-3 text-xl text-ink placeholder:text-muted"
                />
                {imported && imported.count > 0 ? (
                  <p className="mt-2 text-lg text-ink">
                    {formatInt(imported.count)} signe{imported.count > 1 ? "s" : ""} seront
                    proposés.
                  </p>
                ) : null}
                {imported && imported.dropped.length > 0 ? (
                  <p className="mt-1 text-lg text-muted">
                    Ignorés :{" "}
                    {imported.dropped
                      .slice(0, 12)
                      .map((ch) => (ch === " " ? "espace" : ch))
                      .join(" ")}
                    {imported.dropped.length > 12 ? "…" : ""}
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        <div>
          <label htmlFor="table" className="mb-2 block text-lg font-medium">
            Table braille
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              id="table"
              title="Table qui traduit chaque signe en cellule."
              value={table.id}
              onChange={(event) => onChange({ tableId: event.target.value })}
              className="min-h-11 w-full rounded-md border border-line bg-canvas px-3 text-xl text-ink"
            >
              {TABLES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              title="Lister les signes de la table et leurs points."
              onClick={onTable}
              className="btn min-h-11 shrink-0 rounded-md px-4 text-lg font-medium"
            >
              Voir la table
            </button>
          </div>
          <p className="mt-2 text-lg leading-relaxed text-muted">{table.description}</p>
        </div>

        {config.mode !== "train" ? (
          <>
            <Choice
              legend="Erreurs"
              value={config.behavior}
              onChange={(behavior) => onChange({ behavior })}
              options={[
                {
                  value: "block",
                  label: "Bloquant",
                  hint: "On n'avance qu'avec la bonne cellule.",
                  title: "N'avancer qu'avec la bonne cellule.",
                },
                {
                  value: "correct",
                  label: "Correction",
                  hint: "On avance, retour arrière pour rectifier.",
                  title: "Avancer tout de suite. Revenir rectifie.",
                },
              ]}
            />

            <button
              type="button"
              role="switch"
              title="Montrer ou cacher l'erreur dès la saisie."
              aria-checked={config.warn}
              onClick={() => onChange({ warn: !config.warn })}
              className="btn flex min-h-11 items-center justify-between gap-4 rounded-md px-3 py-3 text-left"
            >
              <span>
                <span className="block text-lg font-medium">Avertissement d'erreur</span>
                <span className="mt-1 block text-base leading-snug text-white/80">
                  {config.warn
                    ? config.speech
                      ? "Rouge immédiat. La bonne réponse après deux erreurs sur le même signe. Un son clair si c'est juste, grave en cas d'erreur."
                      : "Rouge immédiat. La bonne réponse s'affiche après deux erreurs sur le même signe."
                    : "Aucune indication. En mode bloquant : « réessayez », sans la solution."}
                </span>
              </span>
              <span
                className={cx(
                  "relative h-7 w-12 shrink-0 rounded-full p-0.5",
                  config.warn ? "bg-white/25" : "bg-black/40",
                )}
                aria-hidden="true"
              >
                <span
                  className={cx(
                    "block size-6 rounded-full transition-transform",
                    config.warn ? "translate-x-5 bg-white" : "bg-white/55",
                  )}
                />
              </span>
            </button>
          </>
        ) : null}

        <button
          type="button"
          role="switch"
          title="Activer ou couper les annonces vocales. Le choix est conservé."
          aria-checked={config.speech}
          onClick={() => onChange({ speech: !config.speech })}
          className="btn flex min-h-11 items-center justify-between gap-4 rounded-md px-3 py-3 text-left"
        >
          <span>
            <span className="block text-lg font-medium">Sortie vocale</span>
            <span className="mt-1 block text-base leading-snug text-white/80">
              {config.speech
                ? config.warn && config.mode !== "train"
                  ? "Écriture : signe ou mot complet. Lecture : points, et le mot en texte. Un son clair si c'est juste, grave en cas d'erreur."
                  : "Écriture : signe ou mot complet. Lecture : points, et le mot en texte."
                : "Coupée."}
            </span>
          </span>
          <span
            className={cx(
              "relative h-7 w-12 shrink-0 rounded-full p-0.5",
              config.speech ? "bg-white/25" : "bg-black/40",
            )}
            aria-hidden="true"
          >
            <span
              className={cx(
                "block size-6 rounded-full transition-transform",
                config.speech ? "translate-x-5 bg-white" : "bg-white/55",
              )}
            />
          </span>
        </button>

        <p className="text-lg leading-relaxed text-muted">
          {onLevels
            ? "Le parcours va des lettres a–j jusqu'aux phrases. 90 % dans ce mode ouvre le niveau suivant. Relâchement, appui et interrupteurs au relâchement forment la cellule. Interrupteurs au bouton passe par Encoder. En écriture, Automatique valide dès l'accord et Explicite attend Entrée. En lecture, Automatique valide dès la saisie et Entrée attend la touche."
            : config.mode === "train"
              ? "Quatre sections. Braille caractère : un accord affiche le caractère. Clavier caractère : un caractère tapé affiche la cellule. Braille texte et Clavier texte ont la saisie à gauche et l'affichage à droite."
              : config.mode === "write"
                ? "Le mode d'accord se choisit ci-dessus. Relâchement, appui et interrupteurs au relâchement forment la cellule. Interrupteurs au bouton passe par Encoder. Automatique valide dès l'accord, en caractères comme en texte. Explicite attend Entrée. Espace saisit l'espace. Retour arrière efface. En texte, ce qui est déjà saisi reste affiché."
                : config.readCommit === "auto"
                  ? "Points, codes, ou les deux. Le signe est validé dès qu'il est saisi, en caractères comme en texte. Espace saisit l'espace. Retour arrière efface. En texte, ce qui est déjà saisi reste affiché."
                  : "Points, codes, ou les deux. Tapez le signe, puis Entrée, en caractères comme en texte. Espace saisit l'espace. Retour arrière efface. En texte, la saisie déjà faite reste affichée."}
        </p>
      </div>

      <section>
        <h2 className="title mb-3 font-serif text-5xl">Sessions</h2>
        <button
          type="button"
          title="Voir les totaux, et effacer les scores, tout ou par mode."
          onClick={onManage}
          className="btn min-h-12 w-full rounded-md text-xl font-semibold"
        >
          Gérer les sessions
        </button>
      </section>
    </div>
  );
}
