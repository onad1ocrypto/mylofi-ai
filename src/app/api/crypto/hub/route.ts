import { NextResponse } from "next/server";
import { getMarketHubPayload } from "@/lib/coinmarketcap";

export const dynamic = "force-dynamic";

export async function GET() {
  const hub = await getMarketHubPayload();
  return NextResponse.json(hub, {
    headers: {
      "Cache-Control": "public, s-maxage=90, stale-while-revalidate=180",
    },
  });
}
