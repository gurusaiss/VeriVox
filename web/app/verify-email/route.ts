import { NextResponse, type NextRequest } from "next/server";
import { getAccounts } from "../../lib/singletons.ts";
import { isError, publicUrl } from "../../lib/http.ts";

/** Confirm an emailed verification link. No session is required: consuming the token is the proof. */
export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  try {
    await getAccounts().verifyEmail(token);
    return NextResponse.redirect(publicUrl(req, "/?verified=1"), { status: 303 });
  } catch (e) {
    if (isError(e, "AccountError")) {
      return NextResponse.redirect(publicUrl(req, `/account?error=${encodeURIComponent(e.message)}`), { status: 303 });
    }
    throw e;
  }
}
