import type { NextRequest } from "next/server";
import { ERROR_STATUS } from "@/lib/errors";
import { getSource } from "@/lib/get-source";
import { createLogger, short, since } from "@/lib/logger";
import { parsePostUrl } from "@/lib/post-url";
import { requestIdFor, runWithRequestContext } from "@/lib/request-context";
import { LookupError, type LookupErrorCode, type RetweetersPage } from "@/lib/types";

const log = createLogger("api/retweeters");

/** GET /api/retweeters?url=<post url>&cursor=<cursor> */
export async function GET(request: NextRequest) {
  const requestId = requestIdFor(request);
  // Sent back so a request in the browser's network tab can be found in the logs.
  const headers = { "x-request-id": requestId };
  const respond = (body: RetweetersPage | { error: LookupErrorCode }, status = 200) =>
    Response.json(body, { status, headers });

  return runWithRequestContext({ requestId }, async () => {
    const start = performance.now();
    const params = request.nextUrl.searchParams;
    const cursor = params.get("cursor");
    const post = parsePostUrl(params.get("url") ?? "");
    if (!post) {
      log.debug({ error: "invalid_url", status: 400, url: short(params.get("url"), 80) ?? "" }, "rejected");
      return respond({ error: "invalid_url" }, ERROR_STATUS.invalid_url);
    }

    const fields = { post: post.statusId, cursor: short(cursor) };
    try {
      const page = await getSource().getRetweeters(post, cursor);
      log.debug(
        { ...fields, status: 200, profiles: page.profiles.length, more: page.nextCursor !== null, ms: since(start) },
        "ok",
      );
      return respond(page);
    } catch (err) {
      if (err instanceof LookupError) {
        const status = ERROR_STATUS[err.code];
        log.debug({ ...fields, error: err.code, status, ms: since(start) }, "lookup error");
        return respond({ error: err.code }, status);
      }
      log.error({ ...fields, status: 500, ms: since(start), err }, "lookup failed");
      return respond({ error: "unknown" }, ERROR_STATUS.unknown);
    }
  });
}
