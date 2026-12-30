export const SUI_NETWORK = "testnet" as const;

export const SUI_RPC_URL =
  process.env.NEXT_PUBLIC_SUI_RPC_URL || "https://fullnode.testnet.sui.io:443";

export const SUI_TESTNET_GRAPHQL_URL =
  process.env.NEXT_PUBLIC_SUI_GRAPHQL_URL ||
  "https://graphql.testnet.sui.io/graphql";

// Deployed Move 2024 Package ID & Shared LofiRegistry Object ID on Sui Testnet
// Publish Tx: H8nt4VaJptTcj7JrffSNBG6zxfVeCdWU3Bpa8phFt64e
export const MYLOFI_PACKAGE_ID =
  process.env.NEXT_PUBLIC_MYLOFI_PACKAGE_ID ||
  "0xcb840596ebda44223c7f7609af00e99b5c31a3830da636d7f45c40071ba1f9e3";

export const MYLOFI_REGISTRY_ID =
  process.env.NEXT_PUBLIC_MYLOFI_REGISTRY_ID ||
  "0x65ad018abac394f3b3c5a916facb38d06c9e58ed9a07b7232821946e10fbaab6";

// Funded Sui Testnet address used ONLY for read-only simulateTransaction in Guest Mode
export const GUEST_SIM_SENDER =
  process.env.NEXT_PUBLIC_GUEST_SIM_SENDER ||
  "0x8c18529c8184147a952ae471f28f27e8f2f59d3085a9097278f4029ece14e05d";

export const SUI_CLOCK_OBJECT_ID = "0x6";

export const WALRUS_AGGREGATOR_URL =
  process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR_URL ||
  "https://aggregator.walrus-testnet.walrus.space";

// Wallet login gate toggle: false during hackathon testing/judging, set true for public launch anti-spam
export const REQUIRE_WALLET_GATE =
  (process.env.NEXT_PUBLIC_REQUIRE_WALLET_GATE || "false").toLowerCase() === "true";

// Owner/Admin Sui wallet addresses allowed to see & test the AI Failover Router console
const DEFAULT_ADMIN_WALLET =
  "0xdf3e0f8736e80cd5a0834c0b72babb86e922bab4ab79b92e3a875239f9b7b941";

export const ADMIN_WALLETS: string[] = (
  process.env.NEXT_PUBLIC_ADMIN_WALLETS || DEFAULT_ADMIN_WALLET
)
  .split(",")
  .map((a) => a.trim().toLowerCase())
  .filter(Boolean);

export function isAdminWallet(address?: string | null): boolean {
  if (!address) return false;
  return ADMIN_WALLETS.includes(address.trim().toLowerCase());
}

export function isMyLofiContractConfigured(): boolean {
  return (
    MYLOFI_PACKAGE_ID.startsWith("0x") &&
    MYLOFI_PACKAGE_ID.length >= 10 &&
    MYLOFI_REGISTRY_ID.startsWith("0x") &&
    MYLOFI_REGISTRY_ID.length >= 10
  );
}

export function explorerTxUrl(digest: string): string {
  return `https://suiscan.xyz/testnet/tx/${encodeURIComponent(digest)}`;
}

export function explorerObjectUrl(objectId: string): string {
  return `https://suiscan.xyz/testnet/object/${encodeURIComponent(objectId)}`;
}

export function explorerPackageUrl(packageId: string): string {
  return `https://suiscan.xyz/testnet/object/${encodeURIComponent(packageId)}`;
}

export function walrusBlobUrl(blobId: string): string {
  return `${WALRUS_AGGREGATOR_URL.replace(/\/+$/, "")}/v1/blobs/${encodeURIComponent(blobId)}`;
}

export function shortAddr(addr: string, start = 6, end = 4): string {
  if (!addr) return "";
  if (addr.length <= start + end + 3) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}
