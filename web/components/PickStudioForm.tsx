"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function PickStudioForm({
  lectures,
  service,
  serviceTitle,
}: {
  lectures: Array<{ id: string; captureSource: string; createdAt: string }>;
  service: string;
  serviceTitle: string;
}) {
  const router = useRouter();
  const [singleId, setSingleId] = useState<string>(lectures[0]?.id ?? "");
  const [multiMode, setMultiMode] = useState(false);
  const [multiIds, setMultiIds] = useState<string[]>(lectures[0] ? [lectures[0].id] : []);

  const toggle = (id: string) => {
    setMultiIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const chosen = multiMode ? multiIds : singleId ? [singleId] : [];

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (chosen.length === 0) return;
    router.push(`/studio?lectures=${encodeURIComponent(chosen.join(","))}&service=${encodeURIComponent(service)}`);
  };

  return (
    <form onSubmit={go} className="card">
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <span className="sparkle-pill">{serviceTitle}</span>
          <h2 style={{ marginTop: 8 }}>Select a recording</h2>
          <div className="kpi">Pick which saved recording you want to open for {serviceTitle.toLowerCase()}.</div>
        </div>
        {lectures.length > 1 && (
          <button
            type="button"
            className="btn small ghost"
            onClick={() => setMultiMode((v) => !v)}
          >
            {multiMode ? "Use single dropdown" : "Select multiple"}
          </button>
        )}
      </div>

      {!multiMode ? (
        <div>
          <label htmlFor="pick-recording">Saved recording</label>
          <select
            id="pick-recording"
            value={singleId}
            onChange={(e) => setSingleId(e.target.value)}
          >
            {lectures.map((l) => (
              <option key={l.id} value={l.id}>
                {l.id} ({l.captureSource} · {l.createdAt.slice(0, 10)})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="studio-grid">
          {lectures.map((l) => (
            <label key={l.id} className="studio-choice">
              <input
                type="checkbox"
                checked={multiIds.includes(l.id)}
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
      )}

      <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" disabled={chosen.length === 0}>
          Open {serviceTitle} →
        </button>
        <a className="btn ghost" href="/">← Dashboard</a>
      </div>
    </form>
  );
}
