import { stat, open } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { getIdentity } from "../../../../lib/auth.ts";
import { getRepo, getService } from "../../../../lib/singletons.ts";
import { isError } from "../../../../lib/http.ts";
import { mediaDir } from "../../../../lib/media.ts";

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".flac": "audio/flac",
};

/** Stream the lecture's uploaded/recorded media with Range support for <audio> seeking. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const identity = await getIdentity();
  if (!identity) return new NextResponse("Unauthorized", { status: 401 });
  const { id: lectureId } = await params;

  try {
    // Enforce course access and the student release gate identically to the transcript.
    await getService().getTranscript(identity.institutionId, lectureId, identity, "view");
  } catch (e) {
    if (isError(e, "NotFoundError")) return new NextResponse("Not found", { status: 404 });
    if (isError(e, "AuthorizationError")) return new NextResponse("Forbidden", { status: 403 });
    throw e;
  }

  const lecture = await getRepo().getLecture(identity.institutionId, lectureId);
  if (!lecture) return new NextResponse("Not found", { status: 404 });

  const baseDir = resolve(mediaDir());
  const filePath = resolve(lecture.mediaRef);
  if (!filePath.startsWith(baseDir + "/") && !filePath.startsWith(baseDir + "\\")) {
    return new NextResponse("No audio file stored for this session", { status: 404 });
  }

  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    return new NextResponse("Audio file unavailable", { status: 404 });
  }

  const contentType = MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  const rangeHeader = req.headers.get("range");
  if (rangeHeader) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!m) return new NextResponse("Invalid range", { status: 416 });
    const start = m[1] ? Number(m[1]) : 0;
    const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) {
      return new NextResponse("Range Not Satisfiable", {
        status: 416,
        headers: { "content-range": `bytes */${size}` },
      });
    }
    const len = end - start + 1;
    const fh = await open(filePath, "r");
    try {
      const buf = Buffer.allocUnsafe(len);
      await fh.read(buf, 0, len, start);
      return new NextResponse(new Uint8Array(buf), {
        status: 206,
        headers: {
          "content-type": contentType,
          "content-length": String(len),
          "content-range": `bytes ${start}-${end}/${size}`,
          "accept-ranges": "bytes",
          "cache-control": "no-store",
        },
      });
    } finally {
      await fh.close();
    }
  }

  const fh = await open(filePath, "r");
  try {
    const buf = Buffer.allocUnsafe(size);
    await fh.read(buf, 0, size, 0);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "content-type": contentType,
        "content-length": String(size),
        "accept-ranges": "bytes",
        "cache-control": "no-store",
      },
    });
  } finally {
    await fh.close();
  }
}
