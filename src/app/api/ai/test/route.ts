import { NextResponse } from "next/server";
import { testAllConfiguredProviders } from "@/lib/ai-router";
import { isPaidApiProtected } from "@/lib/rate-limiter";
import type { ByokOverrides } from "@/lib/types";

// Lightweight cooldown so the diagnostic endpoint cannot be spammed
const lastTestByIp = new Map<string, number>();

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      "local";
    const now = Date.now();
    const prev = lastTestByIp.get(ip) || 0;
    if (now - prev < 4000) {
      return NextResponse.json(
        { error: "Wait 4s before running another live provider test." },
        { status: 429 }
      );
    }
    lastTestByIp.set(ip, now);

    const body = (await request.json().catch(() => ({}))) as {
      byok?: ByokOverrides;
    };

    const results = await testAllConfiguredProviders(body.byok);
    const healthyCount = results.filter((r) => r.status === "ok").length;
    const configuredCount = results.filter((r) => r.configured).length;

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      paidApiProtected: isPaidApiProtected(),
      configuredCount,
      healthyCount,
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Diagnostic failed" },
      { status: 500 }
    );
  }
}
