import { Fragment } from "react";
import { redirect } from "next/navigation";
import { getIdentity, hasRole } from "../../lib/auth.ts";
import { getService } from "../../lib/singletons.ts";
import { releasedAssetsOr404 } from "../../lib/lectures.ts";
import { slidesFromNotes } from "../../lib/slides.ts";
import type { AssetType, RevisionNotes } from "../../../src/types.ts";
import type { StoredAsset } from "../../../src/persistence/repository.ts";
import { AssetPanel } from "../../components/AssetPanel.tsx";
import { PrintButton } from "../../components/PrintButton.tsx";

export const metadata = { title: "Studio · VeriVox" };

function mmss(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

const SERVICE_ASSET: Record<string, AssetType> = {
  notes: "notes",
  pdf: "notes",
  doc: "notes",
  flowchart: "notes",
  slides: "notes",
  flashcards: "flashcards",
  quiz: "quiz",
  actions: "actions",
};

const SERVICE_TITLES: Record<string, string> = {
  notes: "Summary & Revision Notes",
  flashcards: "Flashcards",
  quiz: "Quiz",
  flowchart: "Flowchart",
  slides: "PPT Slides",
  pdf: "PDF Print View",
  doc: "Word Document (.doc)",
  actions: "Action Items & Decisions",
  transcript: "Audio & Transcript",
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ lectures?: string; service?: string }>;
}) {
  const identity = await getIdentity();
  if (!identity) redirect("/login");
  const { lectures: rawIds, service = "notes" } = await searchParams;
  const ids = (rawIds ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (ids.length === 0) redirect(`/pick?feature=${encodeURIComponent(service)}`);

  if (service === "transcript" && ids.length === 1) {
    redirect(`/lectures/${encodeURIComponent(ids[0]!)}/transcript`);
  }

  const canManage = hasRole(identity, ["faculty", "ta", "admin"]);
  const neededAsset = SERVICE_ASSET[service] ?? "notes";

  const results: Array<{ lectureId: string; asset: StoredAsset | null; error?: string }> = [];
  for (const lectureId of ids) {
    try {
      if (canManage) {
        const asset = await getService().ensureAsset(identity.institutionId, lectureId, neededAsset, identity);
        results.push({ lectureId, asset });
      } else {
        const approved = await releasedAssetsOr404(identity, lectureId);
        const asset = approved.find((a) => a.type === neededAsset) ?? null;
        results.push({
          lectureId,
          asset,
          ...(asset ? {} : { error: "This output has not been approved and released yet." }),
        });
      }
    } catch (e) {
      results.push({
        lectureId,
        asset: null,
        error: e instanceof Error ? e.message : "Could not load this recording.",
      });
    }
  }

  const title = SERVICE_TITLES[service] ?? "Studio Output";

  return (
    <>
      <div className="row no-print" style={{ marginBottom: 12 }}>
        <div>
          <span className="eyebrow">Focused output · {ids.length} recording{ids.length === 1 ? "" : "s"}</span>
          <h1>{title}</h1>
        </div>
        <div className="actions">
          {(service === "pdf" || service === "notes") && <PrintButton label="Save as PDF / Print" />}
          <a className="btn small ghost" href={`/pick?feature=${encodeURIComponent(service in SERVICE_ASSET ? service : "notes")}`}>
            Change selection
          </a>
          <a className="btn small ghost" href="/">← Dashboard</a>
        </div>
      </div>

      {results.map(({ lectureId, asset, error }) => {
        const enc = encodeURIComponent(lectureId);
        if (!asset) {
          return (
            <div className="card" key={lectureId}>
              <strong>{lectureId}</strong>
              <p className="muted" style={{ marginTop: 6 }}>{error ?? "Not available yet."}</p>
            </div>
          );
        }

        if (service === "transcript") {
          return (
            <div className="card row" key={lectureId}>
              <div>
                <strong>{lectureId}</strong>
                <div className="kpi">Open the interactive audio player, line summaries &amp; Ask AI.</div>
              </div>
              <a className="btn small" href={`/lectures/${enc}/transcript`}>Open Audio &amp; Transcript →</a>
            </div>
          );
        }

        if (service === "flowchart") {
          const notes = asset.content as RevisionNotes;
          const topics = (notes.topics ?? []).filter((t) => t.points.length > 0);
          return (
            <div className="card" key={lectureId}>
              <div className="row">
                <h2>{lectureId} — Topic Flowchart</h2>
                <a className="btn small ghost no-print" href={`/lectures/${enc}/flowchart`}>Full view</a>
              </div>
              <div className="flow">
                <div className="flow-end">▶ Start</div>
                {topics.map((t, i) => (
                  <Fragment key={i}>
                    <div className="flow-arrow" aria-hidden="true">↓</div>
                    <div className={`flow-node${t.points.some((p) => p.flagged) ? " flagged" : ""}`}>
                      <div className="flow-head">
                        <span className="qnum">{i + 1}</span>
                        <strong>{t.title}</strong>
                        <span className="ts">▶ {mmss(t.start)}</span>
                      </div>
                      <ul>
                        {t.points.slice(0, 3).map((p, j) => (
                          <li key={j} className={p.flagged ? "flag" : ""}>
                            {p.flagged ? "⚠ " : ""}{p.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          );
        }

        if (service === "slides") {
          const slides = slidesFromNotes(asset.content as RevisionNotes);
          return (
            <div className="card" key={lectureId}>
              <div className="row" style={{ marginBottom: 14 }}>
                <h2>{lectureId} — {slides.length + 1} Slides</h2>
                {asset.status === "approved" ? (
                  <a className="btn small" href={`/lectures/${enc}/export/slides.pptx`}>⬇ Download .pptx</a>
                ) : (
                  <a className="btn small ghost" href={`/lectures/${enc}/review?tab=notes`}>Approve notes to download .pptx →</a>
                )}
              </div>
              <div className="slides">
                {slides.map((s, i) => (
                  <div className="slide" key={i}>
                    <div className="slide-n">{i + 1}</div>
                    <div className="slide-title">{s.title}</div>
                    <ul>
                      {s.bullets.slice(0, 3).map((b, j) => (
                        <li key={j} className={b.flagged ? "flag" : ""}>
                          {b.flagged ? "⚠ " : ""}{b.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        return (
          <div key={lectureId}>
            <div className="section-title">{lectureId}</div>
            <AssetPanel
              asset={asset}
              mode={canManage ? "review" : "student"}
              headerExtra={
                <div className="actions no-print">
                  {(service === "doc" || service === "notes" || service === "pdf") && asset.status === "approved" && (
                    <>
                      <a className="btn small ghost" href={`/lectures/${enc}/export/notes.doc`}>⬇ Download .doc</a>
                      <a className="btn small ghost" href={`/lectures/${enc}/export/notes.md`}>⬇ Download .md</a>
                    </>
                  )}
                  {service === "flashcards" && asset.status === "approved" && (
                    <a className="btn small ghost" href={`/lectures/${enc}/export/flashcards.csv`}>⬇ Anki .csv</a>
                  )}
                  {service === "quiz" && asset.status === "approved" && (
                    <a className="btn small ghost" href={`/lectures/${enc}/export/quiz.md`}>⬇ Quiz .md</a>
                  )}
                </div>
              }
            />
          </div>
        );
      })}
    </>
  );
}
