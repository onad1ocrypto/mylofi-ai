import { NextResponse } from "next/server";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Inputs, Transaction } from "@mysten/sui/transactions";
import { buildCompanionTransaction, mistToSuiString } from "@/lib/companion-tx";
import { countOwnedLofiNftsOnChain } from "@/lib/sui-nft-verify";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  SUI_CLOCK_OBJECT_ID,
  SUI_RPC_URL,
  isMyLofiContractConfigured,
} from "@/lib/sui-config";
import type { CompanionTxAction } from "@/lib/types";

export const dynamic = "force-dynamic";

const MIN_GAS_MIST = BigInt(10_000_000); // 0.01 SUI safety threshold
const CLASSIC_GAS_BUDGET = BigInt(20_000_000); // 0.02 SUI (actual adopt is ~0.0054 SUI)

async function buildClassicResolvedTx(
  client: SuiGrpcClient,
  action: CompanionTxAction,
  sender: string,
  coins: Array<{ objectId: string; version: string; digest: string; balance: string }>
): Promise<string> {
  const [regResp, rgpResp] = await Promise.all([
    client.getObject({ objectId: MYLOFI_REGISTRY_ID }),
    client.getReferenceGasPrice(),
  ]);

  const regOwner = regResp.object?.owner as
    | { Shared?: { initialSharedVersion?: string } }
    | undefined;
  const registryInitialVersion =
    regOwner?.Shared?.initialSharedVersion || "1";
  const rgp = BigInt(rgpResp.referenceGasPrice || "1000");

  // Pick enough SUI coins to cover CLASSIC_GAS_BUDGET (up to 10 coins)
  const selectedCoins: Array<{ objectId: string; version: string; digest: string }> = [];
  let sumMist = BigInt(0);
  const sorted = [...coins].sort((a, b) =>
    BigInt(b.balance || "0") > BigInt(a.balance || "0") ? 1 : -1
  );
  for (const c of sorted) {
    selectedCoins.push({
      objectId: c.objectId,
      version: c.version,
      digest: c.digest,
    });
    sumMist += BigInt(c.balance || "0");
    if (sumMist >= CLASSIC_GAS_BUDGET || selectedCoins.length >= 10) break;
  }

  const budget = sumMist < CLASSIC_GAS_BUDGET ? sumMist : CLASSIC_GAS_BUDGET;

  const tx = new Transaction();
  tx.setSender(sender);
  tx.setGasPrice(rgp);
  tx.setGasBudget(budget);
  tx.setGasPayment(selectedCoins);

  const registryArg = tx.object(
    Inputs.SharedObjectRef({
      objectId: MYLOFI_REGISTRY_ID,
      initialSharedVersion: registryInitialVersion,
      mutable: true,
    })
  );
  const clockArg = tx.object(
    Inputs.SharedObjectRef({
      objectId: SUI_CLOCK_OBJECT_ID,
      initialSharedVersion: "1",
      mutable: false,
    })
  );

  const targetPrefix = `${MYLOFI_PACKAGE_ID}::companion`;

  const resolveOwnedCompanion = async (companionId: string) => {
    const objResp = await client.getObject({ objectId: companionId });
    const obj = objResp.object;
    if (!obj?.objectId || !obj.version || !obj.digest) {
      throw new Error("Could not resolve owned LofiCompanion object on Sui Testnet.");
    }
    return tx.object(
      Inputs.ObjectRef({
        objectId: obj.objectId,
        version: obj.version,
        digest: obj.digest,
      })
    );
  };

  switch (action.kind) {
    case "adopt": {
      const cleanName = action.name.trim().slice(0, 24) || "Frosty";
      tx.moveCall({
        target: `${targetPrefix}::adopt_lofi`,
        arguments: [
          registryArg,
          tx.pure.string(cleanName),
          tx.pure.u8(action.archetype),
          clockArg,
        ],
      });
      break;
    }
    case "claim_quest": {
      const companionArg = await resolveOwnedCompanion(action.companionId);
      tx.moveCall({
        target: `${targetPrefix}::claim_daily_quest`,
        arguments: [
          registryArg,
          companionArg,
          tx.pure.u8(action.questId),
          clockArg,
        ],
      });
      break;
    }
    case "equip_cosmetic": {
      const companionArg = await resolveOwnedCompanion(action.companionId);
      tx.moveCall({
        target: `${targetPrefix}::equip_cosmetic`,
        arguments: [
          registryArg,
          companionArg,
          tx.pure.u8(action.cosmeticId),
          clockArg,
        ],
      });
      break;
    }
    case "sync_walrus": {
      const companionArg = await resolveOwnedCompanion(action.companionId);
      tx.moveCall({
        target: `${targetPrefix}::sync_walrus_memory`,
        arguments: [
          registryArg,
          companionArg,
          tx.pure.string(action.walrusBlobId),
          tx.pure.string(action.mood),
          tx.pure.u64(Math.max(0, Math.min(15, Math.round(action.iqBonus)))),
          clockArg,
        ],
      });
      break;
    }
  }

  // Build offline (WITHOUT client) so Sui gRPC does NOT inject the new "Validity" expiration
  // variant that older Nightly Wallet extension builds cannot parse!
  await tx.build();
  return await tx.toJSON();
}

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

    // Strict 1-NFT-per-wallet enforcement for mint/adopt (no admin bypass, no cache)
    if (body.action.kind === "adopt") {
      const owned = await countOwnedLofiNftsOnChain(body.sender);
      if (!owned.checkedOk) {
        return NextResponse.json(
          {
            ok: false,
            code: "OWNERSHIP_CHECK_FAILED",
            error:
              "Could not verify existing NFT ownership on Sui Testnet. Please try again in a moment.",
          },
          { status: 503 }
        );
      }
      if (owned.count > 0) {
        return NextResponse.json(
          {
            ok: false,
            code: "ALREADY_MINTED",
            error:
              "This wallet has already minted a Lofi Yeti NFT (limit: 1 NFT per wallet, locked to your initial choice).",
          },
          { status: 409 }
        );
      }
    }

    const client = new SuiGrpcClient({
      network: "testnet",
      baseUrl: SUI_RPC_URL,
    });

    // 1. Check real Sui Testnet balance + standard SUI coin objects via gRPC
    const [balResp, coinsResp] = await Promise.all([
      client.getBalance({ owner: body.sender }),
      client.listCoins({
        owner: body.sender,
        coinType: "0x2::sui::SUI",
        limit: 20,
      }),
    ]);

    const totalMist = BigInt(balResp.balance?.balance || "0");
    const coinMist = BigInt(balResp.balance?.coinBalance || "0");
    const addressMist = BigInt(balResp.balance?.addressBalance || "0");
    const balanceSui = mistToSuiString(totalMist);

    if (totalMist < MIN_GAS_MIST) {
      return NextResponse.json(
        {
          ok: false,
          code: "INSUFFICIENT_TESTNET_SUI",
          balanceMist: totalMist.toString(),
          balanceSui,
          error: `Insufficient Sui Testnet gas (${balanceSui} SUI). Claim free Testnet SUI from the Faucet and make sure your Sui Wallet is switched to Sui Testnet.`,
        },
        { status: 400 }
      );
    }

    const coins = coinsResp.objects || [];

    // 2. Prefer classic coin-based Transaction (expiration: null, zero "Validity", zero "UnresolvedObject")
    //    for 100% Nightly Wallet compatibility!
    if (coins.length > 0 && coinMist >= MIN_GAS_MIST) {
      const txJson = await buildClassicResolvedTx(
        client,
        body.action,
        body.sender,
        coins
      );
      return NextResponse.json({
        ok: true,
        mode: "classic-coin",
        txJson,
        balanceMist: totalMist.toString(),
        balanceSui,
      });
    }

    // 3. Fallback for pure Address-Balance wallets (0 coin objects, balance > 0)
    const { tx } = buildCompanionTransaction(body.action);
    tx.setSender(body.sender);
    await tx.build({ client });
    const txJson = await tx.toJSON();

    return NextResponse.json({
      ok: true,
      mode: "address-balance",
      txJson,
      balanceMist: totalMist.toString(),
      coinMist: coinMist.toString(),
      addressMist: addressMist.toString(),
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
          ? "Insufficient Sui Testnet SUI for gas. Claim free Testnet SUI from the Faucet and make sure your Sui Wallet is switched to Sui Testnet."
          : msg,
      },
      { status: 400 }
    );
  }
}
