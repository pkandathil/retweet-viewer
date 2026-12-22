import type { NextRequest } from "next/server";
import { ERROR_STATUS } from "@/lib/errors";
import { parsePostUrl } from "@/lib/post-url";
import { getSource } from "@/lib/source";
import { LookupError, type LookupErrorCode } from "@/lib/types";

function fail(code: LookupErrorCode) {
  return Response.json({ error: code }, { status: ERROR_STATUS[code] });
}

/** GET /api/retweeters?url=<post url>&cursor=<cursor> */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const post = parsePostUrl(params.get("url") ?? "");
  if (!post) return fail("invalid_url");

  try {
    const page = await getSource().getRetweeters(post, params.get("cursor"));
    return Response.json(page);
  } catch (err) {
    if (err instanceof LookupError) return fail(err.code);
    console.error("retweeters lookup failed", err);
    return fail("unknown");
  }
}
