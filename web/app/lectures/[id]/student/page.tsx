import { redirect, notFound } from "next/navigation";
import { getIdentity } from "../../../../lib/auth.ts";
import { getRepo } from "../../../../lib/singletons.ts";
import { releasedAssetsOr404 } from "../../../../lib/lectures.ts";
import { AssetPanel } from "../../../../components/AssetPanel.tsx";
import { PrintButton } from "../../../../components/PrintButton.tsx";

export const metadata = { title: "Notes · VeriVox" };

const TAB_LABELS: Record<string, string> = {
  notes: "Revision notes",
  flashcards: "Flashcards",
  quiz: "Quiz",
  actions: "Decisions & actions",
};

export default async function StudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const identity = await getIdentity();
  if (!identity) redirect("/login");

  const { id: lectureId } = await params;
  const { tab } = await searchParams;
  const lecture = await getRepo().getLecture(identity.institutionId, lectureId);
  if (!lecture) notFound();

  const assets = await releasedAssetsOr404(identity, lectureId);
  const enc = encodeURIComponent(lectureId);
  const base = `/lectures/${enc}/export`;
  const exportHref: Record<string, string> = {
    notes: `${base}/notes.md`,
    flashcards: `${base}/flashcards.csv`,
    quiz: `${base}/quiz.md`,
    actions: `${base}/actions.md`,
  };
  const exportLabel: Record<string, string> = {
    notes: "Export .md",
    flashcards: "Export Anki .csv",
    quiz: "Export .md",
    actions: "Export .md",
  };

  const activeAsset = (tab && assets.find((a) => a.type === tab)) || assets[0];

  return (
    <>
      <span className="eyebrow">Study materials</span>
      <h1>{lectureId}</h1>
      <p className="sub">Approved, verified materials — showing one category at a time.</p>

      {assets.length === 0 ? (
        <div className="empty">
          No materials have been released for this session yet. They&apos;re reviewed and approved
          first.
        </div>
      ) : (
        <>
          <div className="tabs" role="navigation" aria-label="Study categories">
            {assets.map((a) => (
              <a
                key={a.id}
                className={`tab${activeAsset?.id === a.id ? " on" : ""}`}
                href={`/lectures/${enc}/student?tab=${a.type}`}
              >
                {TAB_LABELS[a.type] ?? a.type}
              </a>
            ))}
            <a className="tab" href={`/lectures/${enc}/flowchart`}>Flowchart</a>
            <a className="tab" href={`/lectures/${enc}/slides`}>PPT slides</a>
            <a className="tab" href={`/lectures/${enc}/transcript`}>Audio &amp; transcript</a>
          </div>

          {activeAsset && (
            <AssetPanel
              asset={activeAsset}
              mode="student"
              headerExtra={
                <div className="actions">
                  {activeAsset.type === "notes" && (
                    <>
                      <a className="btn small ghost" href={`${base}/notes.doc`}>Export .doc</a>
                      <PrintButton label="Save PDF" />
                    </>
                  )}
                  <a className="btn small ghost" href={exportHref[activeAsset.type]}>
                    {exportLabel[activeAsset.type]}
                  </a>
                </div>
              }
            />
          )}
        </>
      )}

      <p style={{ marginTop: 24 }} className="no-print">
        <a className="btn small" href="/search">Search these sessions →</a>{" "}
        <a className="btn small ghost" href={`/lectures/${enc}/transcript`}>Transcript &amp; captions</a>{" "}
        <a className="btn small ghost" href="/">← Dashboard</a>
      </p>
    </>
  );
}
