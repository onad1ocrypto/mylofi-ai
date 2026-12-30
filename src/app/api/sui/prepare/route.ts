import { NextResponse } from "next/server";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { buildCompanionTransaction, mistToSuiString } from "@/lib/companion-tx";
import { SUI_RPC_URL, isMyLofiContractConfigured } from "@/lib/sui-config";
import type { CompanionTxAction } from "@/lib/types";

export const dynamic = "force-dynamic";

const MIN_GAS_MIST = BigInt(10_000_000); // 0.01 SUI safety threshold

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: CompanionTxAction;
      sender?: string;
    };

    if (!body.action || !body.sender) {
      return NextResponse.json(
        { ok: false, error: "Missing transaction action or wallet address." },
        { status: 400 }
      );
    }

    if (!isMyLofiContractConfigured()) {
      return NextResponse.json(
        { ok: false, error: "MyLofi Move package is not configured yet." },
        { status: 400 }
      );
    }

    const client = new SuiGrpcClient({
      network: "testnet",
      baseUrl: SUI_RPC_URL,
    });

    // 1. Check real Sui Testnet balance (coinBalance + addressBalance) via gRPC
    const balResp = await client.getBalance({ owner: body.sender });
    const totalMist = BigInt(balResp.balance?.balance || "0");
    const balanceSui = mistToSuiString(totalMist);

    if (totalMist < MIN_GAS_MIST) {
      return NextResponse.json(
        {
          ok: false,
          code: "INSUFFICIENT_TESTNET_SUI",
          balanceMist: totalMist.toString(),
          balanceSui,
          error: `Insufficient Sui Testnet gas (${balanceSui} SUI). Claim free Testnet SUI from the Faucet and ensure Nightly Wallet is switched to Sui Testnet.`,
        },
        { status: 400 }
      );
    }

    // 2. Build & resolve SharedObjects + GasData via Sui gRPC (avoids deprecated JSON-RPC!)
    const { tx } = buildCompanionTransaction(body.action);
    tx.setSender(body.sender);

    await tx.build({ client });
    const txJson = await tx.toJSON();

    return NextResponse.json({
      ok: true,
      txJson,
      balanceMist: totalMist.toString(),
      balanceSui,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isInsufficient =
      /insufficient|gas selection|no gas|balance/i.test(msg);
    return NextResponse.json(
      {
        ok: false,
        code: isInsufficient ? "INSUFFICIENT_TESTNET_SUI" : "PREPARE_FAILED",
        error: isInsufficient
          ? "Insufficient Sui Testnet SUI for gas. Claim Testnet SUI from the Faucet and make sure Nightly Wallet is on Sui Testnet."
          : msg,
      },
      { status: 400 }
    );
  }
}
