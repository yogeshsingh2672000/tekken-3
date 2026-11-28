import type { NextRequest } from "next/server";
import { serveLocalFile } from "@/lib/library";

// Serves your own (optional) BIOS dump from the local ./bios folder.
export async function GET(_req: NextRequest, ctx: RouteContext<"/bios/[name]">) {
  const { name } = await ctx.params;
  return serveLocalFile("bios", name, "GET");
}

export async function HEAD(_req: NextRequest, ctx: RouteContext<"/bios/[name]">) {
  const { name } = await ctx.params;
  return serveLocalFile("bios", name, "HEAD");
}
