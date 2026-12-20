import { useEffect, useRef, useState } from "react";

type Flash = "copy" | "save" | "export";

const FLASH_MS = 2000;

function ActionButton({
  label,
  flashLabel,
  title,
  disabled,
  flashing,
  onClick,
}: {
  label: string;
  flashLabel: string;
  title?: string;
  disabled: boolean;
  flashing: boolean;
  onClick: () => void;
}) {
  const text = flashing ? flashLabel : label;
  return (
    <button
      type="button"
      title={title}
      aria-label={flashing ? flashLabel : title}
      disabled={disabled || flashing}
      data-flash={flashing ? "1" : undefined}
      onClick={onClick}
      className="btn min-h-11 rounded-md px-3 text-lg"
    >
      <span className="grid">
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          {label}
        </span>
        <span className="col-start-1 row-start-1">{text}</span>
      </span>
    </button>
  );
}

export function FileActions({
  copyTitle,
  onCopy,
  disabled,
  saveTitle,
  onSave,
  exportTitle,
  onExport,
  className,
}: {
  copyTitle: string;
  onCopy: () => void | Promise<void>;
  disabled: boolean;
  saveTitle?: string;
  onSave?: () => void;
  exportTitle?: string;
  onExport?: () => void;
  className?: string;
}) {
  const [flash, setFlash] = useState<Flash | null>(null);
  const [copyError, setCopyError] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function show(next: Flash) {
    setCopyError(false);
    setFlash(next);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setFlash(null);
      timer.current = null;
    }, FLASH_MS);
  }

  async function copy() {
    try {
      await onCopy();
      show("copy");
    } catch {
      setFlash(null);
      setCopyError(true);
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? "mt-3"}`}>
      <ActionButton
        label="Copier"
        flashLabel="Copié"
        title={copyTitle}
        disabled={disabled}
        flashing={flash === "copy"}
        onClick={() => void copy()}
      />
      {onSave ? (
        <ActionButton
          label="Sauvegarder"
          flashLabel="TXT/BRL"
          title={saveTitle}
          disabled={disabled}
          flashing={flash === "save"}
          onClick={() => {
            onSave();
            show("save");
          }}
        />
      ) : null}
      {onExport ? (
        <ActionButton
          label="Exporter"
          flashLabel="PDF"
          title={exportTitle}
          disabled={disabled}
          flashing={flash === "export"}
          onClick={() => {
            onExport();
            show("export");
          }}
        />
      ) : null}
      <span className="sr-only" aria-live="polite">
        {flash === "copy" ? "Copié" : null}
        {flash === "save" ? "TXT/BRL" : null}
        {flash === "export" ? "PDF" : null}
        {copyError ? "Copie impossible." : null}
      </span>
    </div>
  );
}
