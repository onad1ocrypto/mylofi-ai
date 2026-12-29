import { NextResponse } from "next/server";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { buildCompanionTransaction, mistToSuiString } from "@/lib/companion-tx";
import {
  GUEST_SIM_SENDER,
  MYLOFI_PACKAGE_ID,
  SUI_RPC_URL,
  isMyLofiContractConfigured,
} from "@/lib/sui-config";
import type { CompanionTxAction, DryRunSummary } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: CompanionTxAction;
      connectedAddress?: string;
    };

    if (!body.action) {
      return NextResponse.json({ error: "Missing transaction action" }, { status: 400 });
    }

    if (!isMyLofiContractConfigured()) {
      return NextResponse.json(
        { error: "MyLofi Move package not configured yet." },
        { status: 400 }
      );
    }

    const client = new SuiGrpcClient({
      network: "testnet",
      baseUrl: SUI_RPC_URL,
    });

    const modeLabel = `Move 2024 (${MYLOFI_PACKAGE_ID.slice(0, 8)}...::companion) · Sui gRPC`;

    const candidateSenders = body.connectedAddress
      ? [
          { address: body.connectedAddress, isGuest: false },
          { address: GUEST_SIM_SENDER, isGuest: true },
        ]
      : [{ address: GUEST_SIM_SENDER, isGuest: true }];

    let lastError: string | undefined;

    for (const candidate of candidateSenders) {
      try {
        const { tx } = buildCompanionTransaction(body.action);
        tx.setSender(candidate.address);

        const sim = await client.simulateTransaction({
          transaction: tx,
          include: { effects: true, events: true },
        });

        const txResult =
          sim.$kind === "Transaction" ? sim.Transaction : sim.FailedTransaction;
        const effects = txResult?.effects;
        const gas = effects?.gasUsed;
        const computation = gas?.computationCost ?? "0";
        const storage = gas?.storageCost ?? "0";
        const rebate = gas?.storageRebate ?? "0";
        const netMist = BigInt(computation) + BigInt(storage) - BigInt(rebate);

        const changed = effects?.changedObjects ?? [];
        const createdCount = changed.filter(
          (o) => o.idOperation === "Created"
        ).length;
        const mutatedCount = changed.filter(
          (o) => o.idOperation === "None" && o.outputState === "ObjectWrite"
        ).length;

        const statusObj = txResult?.status as
          | { success?: boolean; error?: unknown }
          | undefined;
        const isOk = Boolean(statusObj?.success);
        const errMsg = statusObj?.error
          ? typeof statusObj.error === "string"
            ? statusObj.error
            : JSON.stringify(statusObj.error)
          : undefined;

        const summary: DryRunSummary = {
          ok: isOk,
          network: "testnet",
          senderUsed: candidate.address,
          isGuestSimulation: candidate.isGuest,
          modeLabel: candidate.isGuest
            ? `${modeLabel} · Guest Live Dry-Run`
            : `${modeLabel} · Wallet Dry-Run`,
          computationCostMist: computation,
          storageCostMist: storage,
          storageRebateMist: rebate,
          netGasSui: mistToSuiString(netMist < BigInt(0) ? BigInt(0) : netMist),
          effectsStatus: isOk ? "success" : "failed",
          createdObjectsCount: createdCount,
          mutatedObjectsCount: mutatedCount,
          eventsCount: txResult?.events?.length ?? 0,
          errorMessage: errMsg,
        };
        return NextResponse.json(summary);
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    const failed: DryRunSummary = {
      ok: false,
      network: "testnet",
      senderUsed: body.connectedAddress || GUEST_SIM_SENDER,
      isGuestSimulation: !body.connectedAddress,
      modeLabel,
      computationCostMist: "0",
      storageCostMist: "0",
      storageRebateMist: "0",
      netGasSui: "0.0",
      effectsStatus: "rpc_error",
      createdObjectsCount: 0,
      mutatedObjectsCount: 0,
      eventsCount: 0,
      errorMessage: lastError || "Sui Testnet gRPC simulation failed",
    };
    return NextResponse.json(failed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Dry-run API error" },
      { status: 500 }
    );
  }
}
