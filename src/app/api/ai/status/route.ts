import { NextResponse } from "next/server";
import {
  getProviderQuotaAlerts,
  getServerProviderSummary,
} from "@/lib/ai-router";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  REQUIRE_WALLET_GATE,
  SUI_NETWORK,
  isAdminWallet,
  isMyLofiContractConfigured,
} from "@/lib/sui-config";
import {
  WALLET_DAILY_LIMIT,
  WALRUS_DAILY_LIMIT,
  isPaidApiProtected,
} from "@/lib/rate-limiter";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get("wallet")?.trim() || "";
  const admin = isAdminWallet(wallet);
  const ai = getServerProviderSummary();

  return NextResponse.json({
    app: "MyLofi AI",
    network: SUI_NETWORK,
    contractConfigured: isMyLofiContractConfigured(),
    packageId: MYLOFI_PACKAGE_ID || null,
    registryId: MYLOFI_REGISTRY_ID || null,
    walletGateRequired: REQUIRE_WALLET_GATE,
    paidApiProtected: isPaidApiProtected(),
    walletDailyLimit: WALLET_DAILY_LIMIT,
    walrusDailyLimit: WALRUS_DAILY_LIMIT,
    order: ai.order,
    providers: ai.providers,
    // Strictly owner-only: regular visitors/users never see server API limit alerts
    quotaAlerts: admin ? getProviderQuotaAlerts() : [],
  });
}
