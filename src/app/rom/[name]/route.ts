import type { NextRequest } from "next/server";
import { serveLocalFile } from "@/lib/library";

// Serves a disc image from the local ./games folder to the in-browser emulator.
export async function GET(_req: NextRequest, ctx: RouteContext<"/rom/[name]">) {
  const { name } = await ctx.params;
  return serveLocalFile("game", name, "GET");
}

export async function HEAD(_req: NextRequest, ctx: RouteContext<"/rom/[name]">) {
  const { name } = await ctx.params;
  return serveLocalFile("game", name, "HEAD");
}
