import type { NextRequest } from "next/server";
import { ERROR_STATUS } from "@/lib/errors";
import { getSource } from "@/lib/get-source";
import { createLogger, short, since } from "@/lib/logger";
import { requestIdFor, runWithRequestContext } from "@/lib/request-context";
import { LookupError } from "@/lib/types";

const log = createLogger("api/media");

/** GET /api/profiles/:handle/media?cursor=<cursor> */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/profiles/[handle]/media">) {
  const requestId = requestIdFor(request);
  const headers = { "x-request-id": requestId };

  return runWithRequestContext({ requestId }, async () => {
    const start = performance.now();
    const { handle } = await ctx.params;
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
      log.debug({ error: "invalid_url", status: 400 }, "rejected");
      return Response.json({ error: "invalid_url" }, { status: 400, headers });
    }

    const cursor = request.nextUrl.searchParams.get("cursor");
    try {
      const page = await getSource().getProfileMedia(handle, cursor);
      log.debug({ handle, cursor: short(cursor), status: 200, items: page.items.length, ms: since(start) }, "ok");
      return Response.json(page, { headers });
    } catch (err) {
      const code = err instanceof LookupError ? err.code : "unknown";
      const status = ERROR_STATUS[code];
      if (code === "unknown") log.error({ handle, cursor: short(cursor), status, ms: since(start), err }, "lookup failed");
      else log.debug({ handle, cursor: short(cursor), error: code, status, ms: since(start) }, "lookup error");
      return Response.json({ error: code }, { status, headers });
    }
  });
}
