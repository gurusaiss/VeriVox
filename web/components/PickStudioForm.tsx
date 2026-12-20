"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const SERVICES = [
  { key: "notes", title: "Summary & Revision Notes", desc: "Cited, confidence-scored study notes by topic." },
  { key: "flashcards", title: "Flashcards", desc: "Interactive flip-cards + Anki CSV export." },
  { key: "quiz", title: "Quiz", desc: "Self-grading MCQs with grounded explanations." },
  { key: "flowchart", title: "Flowchart", desc: "Step-by-step visual topic flow diagram." },
  { key: "slides", title: "PPT Slides (.pptx)", desc: "Slide deck preview + PowerPoint download." },
  { key: "pdf", title: "PDF (Print View)", desc: "Clean printable layout ready for Save as PDF." },
  { key: "doc", title: "DOC (Word Document)", desc: "Downloadable .doc summary for Word/Docs." },
  { key: "actions", title: "Action Items & Decisions", desc: "Trackable commitments with owners and timestamps." },
  { key: "transcript", title: "Audio & Transcript", desc: "Interactive player, line summaries & Ask AI." },
] as const;

export function PickStudioForm({
  lectures,
  initialService,
}: {
  lectures: Array<{ id: string; captureSource: string; createdAt: string }>;
  initialService: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(lectures[0] ? [lectures[0].id] : []);
  const [service, setService] = useState<string>(
    SERVICES.some((s) => s.key === initialService) ? initialService : "notes",
  );

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.length === 0) return;
    router.push(`/studio?lectures=${encodeURIComponent(selected.join(","))}&service=${encodeURIComponent(service)}`);
  };

  return (
    <form onSubmit={go}>
      <div className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <div>
            <span className="sparkle-pill">Step 1 · Select recordings</span>
            <div className="kpi" style={{ marginTop: 4 }}>
              Pick one or multiple processed recordings to include.
            </div>
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn small ghost"
              onClick={() => setSelected(lectures.map((l) => l.id))}
            >
              Select all
            </button>
            <button type="button" className="btn small ghost" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        </div>
        <div className="studio-grid">
          {lectures.map((l) => (
            <label key={l.id} className="studio-choice">
              <input
                type="checkbox"
                checked={selected.includes(l.id)}
                onChange={() => toggle(l.id)}
              />
              <div>
                <div className="session-id">{l.id}</div>
                <div className="kpi">
                  <span className="chip">{l.captureSource}</span> · {l.createdAt.slice(0, 10)}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="card">
        <span className="sparkle-pill">Step 2 · Choose output format</span>
        <div className="kpi" style={{ marginTop: 4, marginBottom: 8 }}>
          Only the format you pick will be shown — saved outputs load straight from the database without re-running the AI.
        </div>
        <div className="studio-grid">
          {SERVICES.map((s) => (
            <label key={s.key} className="studio-choice">
              <input
                type="radio"
                name="service"
                value={s.key}
                checked={service === s.key}
                onChange={() => setService(s.key)}
              />
              <div>
                <strong>{s.title}</strong>
                <div className="kpi">{s.desc}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" disabled={selected.length === 0}>
          Open {SERVICES.find((s) => s.key === service)?.title ?? "output"} ({selected.length}) →
        </button>
        <a className="btn ghost" href="/">← Dashboard</a>
      </div>
    </form>
  );
}
