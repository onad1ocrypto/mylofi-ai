import { NextResponse } from "next/server";
import { getCoreMarketSnapshot } from "@/lib/coinmarketcap";

export async function GET() {
  const snapshot = await getCoreMarketSnapshot();
  return NextResponse.json(snapshot);
}
