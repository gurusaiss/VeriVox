"use client";
import { useState } from "react";

const OUTPUT_OPTIONS = [
  { value: "notes", label: "Revision notes" },
  { value: "flashcards", label: "Flashcards" },
  { value: "quiz", label: "Quiz" },
  { value: "actions", label: "Action items" },
] as const;

/** Process runs on the background queue; lets staff choose which assets to generate after upload. */
export function ProcessForm({ id, defaultOpen = false }: { id: string; defaultOpen?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(defaultOpen);
  const [selected, setSelected] = useState<string[]>(["notes", "flashcards", "quiz", "actions"]);

  const toggle = (val: string) => {
    setSelected((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
  };

  return (
    <form
      action={`/lectures/${encodeURIComponent(id)}/process`}
      method="post"
      style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}
      onSubmit={(e) => {
        if (busy || selected.length === 0) e.preventDefault();
        else setBusy(true);
      }}
    >
      {open && (
        <div className="gen-options" role="group" aria-label="Choose what to generate">
          {OUTPUT_OPTIONS.map((opt) => (
            <label key={opt.value} className="gen-opt">
              <input
                type="checkbox"
                name="types"
                value={opt.value}
                checked={selected.includes(opt.value)}
                onChange={() => toggle(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      )}
      {!open && (
        <button
          type="button"
          className="btn small ghost"
          onClick={() => setOpen(true)}
          title="Choose which outputs to generate"
        >
          Options
        </button>
      )}
      <button className="btn small" aria-disabled={busy || selected.length === 0} disabled={selected.length === 0}>
        {busy ? (
          <>
            <span className="spinner" /> Transcribing &amp; verifying… this can take a minute
          </>
        ) : open ? (
          "▶ Generate selected"
        ) : (
          "▶ Process"
        )}
      </button>
    </form>
  );
}
