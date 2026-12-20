import { NextResponse, type NextRequest } from "next/server";
import { getIdentity, hasRole } from "../../../../lib/auth.ts";
import { getService } from "../../../../lib/singletons.ts";
import type { AssetType } from "../../../../../src/types.ts";
import { ComplianceError, ConflictError, NotFoundError } from "../../../../../src/services/lecture-service.ts";
import { forbidResponse, htmlError, escapeHtml, isError, publicUrl } from "../../../../lib/http.ts";

const VALID_TYPES = new Set<AssetType>(["notes", "flashcards", "quiz", "actions"]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const identity = await getIdentity();
  if (!hasRole(identity, ["faculty", "ta", "admin"])) return forbidResponse();
  const { id: lectureId } = await params;

  let assetTypes: AssetType[] | undefined;
  try {
    const form = await req.formData();
    const raw = form.getAll("types").map((v) => String(v)).filter((v): v is AssetType => VALID_TYPES.has(v as AssetType));
    if (raw.length > 0) assetTypes = raw;
  } catch {
    /* empty or non-form body: default to generating all asset types */
  }

  try {
    // Enqueues and returns immediately — the pipeline (transcription + LLM
    // calls) runs on the background job queue, not inline in this request.
    await getService().enqueueProcessLecture(identity!.institutionId, lectureId, {
      diarize: true,
      ...(assetTypes ? { assetTypes } : {}),
    });
  } catch (e) {
    if (isError(e, "ComplianceError")) {
      return htmlError(
        409,
        `<h1>Processing blocked</h1><div class="notice">${escapeHtml(e.message)}</div><p><a href="/">← Dashboard</a></p>`,
      );
    }
    if (isError(e, "NotFoundError")) return htmlError(404, `<h1>Lecture not found</h1><p><a href="/">← Dashboard</a></p>`);
    if (isError(e, "ConflictError")) {
      return htmlError(
        409,
        `<h1>Cannot process</h1><div class="notice">${escapeHtml(e.message)}</div><p><a href="/">← Dashboard</a></p>`,
      );
    }
    // Provider/transcription failures (bad key, unreadable audio, rate limit): show a
    // readable page instead of Next's bare 500, and log the full error server-side.
    console.error("lecture.process.failed", lectureId, e);
    const detail = e instanceof Error ? e.message.slice(0, 300) : "Unknown error";
    return htmlError(
      502,
      `<h1>Processing failed</h1><div class="notice">${escapeHtml(detail)}</div>` +
        `<p>Check the provider settings and the audio file, then delete this session and create it again.</p>` +
        `<p><a href="/">← Dashboard</a></p>`,
    );
  }

  // Nothing to review yet — the job just started. Back to the dashboard,
  // which shows the lecture as "processing" and refreshes itself.
  return NextResponse.redirect(publicUrl(req, `/?queued=${encodeURIComponent(lectureId)}`), {
    status: 303,
  });
}
