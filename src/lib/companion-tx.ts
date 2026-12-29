import { Transaction } from "@mysten/sui/transactions";
import {
  MYLOFI_PACKAGE_ID,
  MYLOFI_REGISTRY_ID,
  SUI_CLOCK_OBJECT_ID,
  isMyLofiContractConfigured,
} from "./sui-config";
import type { CompanionTxAction } from "./types";

export function mistToSuiString(mist: bigint): string {
  const whole = mist / BigInt(1_000_000_000);
  const frac = (mist % BigInt(1_000_000_000))
    .toString()
    .padStart(9, "0")
    .slice(0, 5)
    .replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}.0`;
}

export function buildCompanionTransaction(action: CompanionTxAction): {
  tx: Transaction;
  label: string;
} {
  if (!isMyLofiContractConfigured()) {
    throw new Error("MyLofi Move package is not configured yet.");
  }

  const tx = new Transaction();
  const targetPrefix = `${MYLOFI_PACKAGE_ID}::companion`;

  switch (action.kind) {
    case "adopt": {
      const cleanName = action.name.trim().slice(0, 24) || "Frosty";
      tx.moveCall({
        target: `${targetPrefix}::adopt_lofi`,
        arguments: [
          tx.object(MYLOFI_REGISTRY_ID),
          tx.pure.string(cleanName),
          tx.pure.u8(action.archetype),
          tx.object(SUI_CLOCK_OBJECT_ID),
        ],
      });
      return { tx, label: `Adopt ${cleanName} Dynamic NFT` };
    }
    case "claim_quest": {
      tx.moveCall({
        target: `${targetPrefix}::claim_daily_quest`,
        arguments: [
          tx.object(MYLOFI_REGISTRY_ID),
          tx.object(action.companionId),
          tx.pure.u8(action.questId),
          tx.object(SUI_CLOCK_OBJECT_ID),
        ],
      });
      return { tx, label: `Claim Daily Quest Q-0${action.questId + 1}` };
    }
    case "equip_cosmetic": {
      tx.moveCall({
        target: `${targetPrefix}::equip_cosmetic`,
        arguments: [
          tx.object(MYLOFI_REGISTRY_ID),
          tx.object(action.companionId),
          tx.pure.u8(action.cosmeticId),
          tx.object(SUI_CLOCK_OBJECT_ID),
        ],
      });
      return { tx, label: `Equip 3D Cosmetic #${action.cosmeticId}` };
    }
    case "sync_walrus": {
      tx.moveCall({
        target: `${targetPrefix}::sync_walrus_memory`,
        arguments: [
          tx.object(MYLOFI_REGISTRY_ID),
          tx.object(action.companionId),
          tx.pure.string(action.walrusBlobId),
          tx.pure.string(action.mood),
          tx.pure.u64(Math.max(0, Math.min(15, Math.round(action.iqBonus)))),
          tx.object(SUI_CLOCK_OBJECT_ID),
        ],
      });
      return { tx, label: `Sync Walrus Memory Blob On-Chain` };
    }
  }
}
