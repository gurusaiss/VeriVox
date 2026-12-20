import { redirect } from "next/navigation";
import { getIdentity, hasRole } from "../../lib/auth.ts";
import { getRepo } from "../../lib/singletons.ts";
import { TOOL_TILES, INPUT_TILES } from "../../lib/features.ts";
import { Tile } from "../../components/Tile.tsx";
import { ProcessForm } from "../../components/ProcessButton.tsx";
import { LectureStatusBadge } from "../../components/Badge.tsx";
import { PickStudioForm } from "../../components/PickStudioForm.tsx";

export const metadata = { title: "Choose recordings & format · VeriVox" };

export default async function PickPage({
  searchParams,
}: {
  searchParams: Promise<{ feature?: string }>;
}) {
  const identity = await getIdentity();
  if (!identity) redirect("/login");
  const { feature } = await searchParams;
  const tool = TOOL_TILES.find((t) => t.key === feature);
  if (!tool) redirect("/");
  if (tool.key === "search") redirect("/search");

  const canManage = hasRole(identity, ["faculty", "ta", "admin"]);
  const lectures = await getRepo().listLecturesByCourse(identity.institutionId, identity.courseId!);
  const processed = lectures.filter((l) => l.status === "processed");
  const pending = canManage ? lectures.filter((l) => l.status === "created") : [];

  return (
    <>
      <span className="eyebrow">Multi-layer studio</span>
      <h1>{tool.title}</h1>
      <p className="sub">
        Select one or more saved recordings, choose your output format, and view only what you asked for.
      </p>

      {processed.length === 0 ? (
        <div className="empty">
          <strong>No processed recordings yet</strong>
          <div style={{ marginBottom: 16 }}>
            {canManage ? "Upload or record something first, or process a waiting item below." : "Ask your instructor to release a session."}
          </div>
          {canManage && (
            <div className="tiles" style={{ textAlign: "left" }}>
              {INPUT_TILES.map((t) => (
                <Tile key={t.key} tile={t} href={`/new?mode=${t.key}`} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <PickStudioForm
          lectures={processed.map((l) => ({ id: l.id, captureSource: l.captureSource, createdAt: l.createdAt }))}
          initialService={tool.key}
        />
      )}

      {pending.length > 0 && (
        <>
          <div className="section-title">Waiting to process</div>
          {pending.map((l) => (
            <div className="card session" key={l.id}>
              <div>
                <div className="session-id">{l.id}</div>
                <div className="kpi" style={{ marginTop: 4 }}>
                  <LectureStatusBadge status={l.status} /> <span className="chip">{l.captureSource}</span>
                </div>
              </div>
              <ProcessForm id={l.id} />
            </div>
          ))}
        </>
      )}
    </>
  );
}
