import { NextResponse } from "next/server";

/**
 * True when `e` is one of our domain errors, matched by name rather than `instanceof`:
 * the app code is bundled into several server chunks, and a class can end up with more than
 * one identity there, which silently turns a 409/404/validation message into a generic 500.
 */
export function isError(e: unknown, name: string): e is Error {
  return e instanceof Error && e.name === name;
}

export function forbidResponse(): NextResponse {
  return new NextResponse("<h1>403 — not permitted for your role</h1>", {
    status: 403,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export function htmlError(status: number, body: string): NextResponse {
  return new NextResponse(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Resolve `path` against the caller-visible origin rather than `req.url`.
 * Behind a TLS-terminating reverse proxy (e.g. Render) when Next binds `0.0.0.0`,
 * `req.url` can be `http://0.0.0.0:10000/...`, which browsers block on form
 * redirects under `form-action 'self'`.
 */
export function publicUrl(req: Request, path: string): URL {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))?.split(",")[0]?.trim();
  if (host && !host.startsWith("0.0.0.0")) {
    const proto =
      req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (req.url.startsWith("https:") ? "https" : "http");
    return new URL(path, `${proto}://${host}`);
  }
  return new URL(path, req.url);
}
