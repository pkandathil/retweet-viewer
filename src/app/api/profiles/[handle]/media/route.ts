import type { NextRequest } from "next/server";
import { ERROR_STATUS } from "@/lib/errors";
import { getSource } from "@/lib/source";
import { LookupError } from "@/lib/types";

/** GET /api/profiles/:handle/media?cursor=<cursor> */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/profiles/[handle]/media">) {
  const { handle } = await ctx.params;
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
    return Response.json({ error: "invalid_url" }, { status: 400 });
  }

  try {
    const page = await getSource().getProfileMedia(handle, request.nextUrl.searchParams.get("cursor"));
    return Response.json(page);
  } catch (err) {
    const code = err instanceof LookupError ? err.code : "unknown";
    if (code === "unknown") console.error("media lookup failed", err);
    return Response.json({ error: code }, { status: ERROR_STATUS[code] });
  }
}
