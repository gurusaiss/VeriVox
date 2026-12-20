import { NextResponse, type NextRequest } from "next/server";
import { getIdentity } from "../../../lib/auth.ts";
import { getService } from "../../../lib/singletons.ts";
import { isError } from "../../../lib/http.ts";
import { getLLMProvider } from "../../../../src/providers/llm/index.ts";
import { ground } from "../../../../src/pipeline/grounding.ts";
import { config } from "../../../../src/config.ts";

type CachedAnswer = {
  answer: string;
  citedSegmentIds: string[];
  confidence: number;
  flagged: boolean;
};

const g = globalThis as unknown as { __qaCache?: Map<string, CachedAnswer> };
function qaCache(): Map<string, CachedAnswer> {
  if (!g.__qaCache) g.__qaCache = new Map();
  return g.__qaCache;
}

/** Grounded Q&A over one session's transcript (optionally anchored to a clicked segment), cached to save LLM tokens. */
export async function POST(req: NextRequest) {
  const identity = await getIdentity();
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { lectureId?: string; segmentId?: string | null; question?: string };
  try {
    body = (await req.json()) as { lectureId?: string; segmentId?: string | null; question?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const lectureId = String(body.lectureId ?? "").trim();
  const question = String(body.question ?? "").trim().slice(0, 600);
  const segmentId = body.segmentId ? String(body.segmentId).trim() : null;
  if (!lectureId || !question) {
    return NextResponse.json({ error: "Provide a question and session id." }, { status: 400 });
  }

  let transcript;
  try {
    transcript = await getService().getTranscript(identity.institutionId, lectureId, identity, "view");
  } catch (e) {
    if (isError(e, "NotFoundError")) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (isError(e, "AuthorizationError")) return NextResponse.json({ error: e.message }, { status: 403 });
    throw e;
  }

  const cacheKey = `${identity.institutionId}:${lectureId}:${segmentId ?? ""}:${question.toLowerCase()}`;
  const cached = qaCache().get(cacheKey);
  if (cached) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const llm = getLLMProvider();
  if (!llm.askQuestion) {
    return NextResponse.json({ error: "Q&A is not supported by the active LLM provider." }, { status: 501 });
  }

  const draft = await llm.askQuestion(transcript, segmentId, question);
  const segMap = new Map(transcript.segments.map((s) => [s.id, s]));
  const grounded = ground(draft, segMap, config.quality.confidenceFlagThreshold);

  if (grounded.ungrounded) {
    return NextResponse.json({
      answer: "I couldn't verify an answer to that from the transcript.",
      citedSegmentIds: [],
      confidence: 0,
      flagged: true,
    });
  }

  const payload: CachedAnswer = {
    answer: grounded.text,
    citedSegmentIds: grounded.sourceRefs,
    confidence: grounded.confidence,
    flagged: grounded.flagged,
  };
  const cache = qaCache();
  if (cache.size >= 500) cache.clear();
  cache.set(cacheKey, payload);

  return NextResponse.json({ ...payload, cached: false });
}
