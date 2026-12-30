import { NextResponse } from "next/server";
import { getCryptoNewsPayload } from "@/lib/crypto-news";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getCryptoNewsPayload();
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300",
    },
  });
}
