import { NextResponse } from "next/server";
import { getServerProviderSummary } from "@/lib/ai-router";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  REQUIRE_WALLET_GATE,
  SUI_NETWORK,
  isMyLofiContractConfigured,
} from "@/lib/sui-config";
import { isPaidApiProtected } from "@/lib/rate-limiter";

export async function GET() {
  const ai = getServerProviderSummary();
  return NextResponse.json({
    app: "MyLofi AI",
    network: SUI_NETWORK,
    contractConfigured: isMyLofiContractConfigured(),
    packageId: MYLOFI_PACKAGE_ID || null,
    registryId: MYLOFI_REGISTRY_ID || null,
    walletGateRequired: REQUIRE_WALLET_GATE,
    paidApiProtected: isPaidApiProtected(),
    order: ai.order,
    providers: ai.providers,
  });
}
