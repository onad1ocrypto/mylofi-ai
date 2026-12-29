import type { WalrusUploadResult } from "./types";
import { WALRUS_AGGREGATOR_URL } from "./sui-config";

const DEFAULT_PUBLISHERS = [
  "https://publisher.walrus-testnet.walrus.space",
  "https://publisher.testnet.walrus.atalma.io",
  "https://wal-publisher-testnet.staketab.org",
];

function getPublisherList(): string[] {
  const envVal = process.env.WALRUS_PUBLISHER_URLS;
  if (!envVal) return DEFAULT_PUBLISHERS;
  const parsed = envVal
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_PUBLISHERS;
}

interface WalrusPutResponse {
  newlyCreated?: {
    blobObject?: {
      id?: string;
      blobId?: string;
      storage?: { endEpoch?: number };
    };
  };
  alreadyCertified?: {
    blobId?: string;
    endEpoch?: number;
  };
}

export async function uploadBytesToWalrus(
  bytes: Uint8Array,
  contentType = "image/png",
  epochs = 5
): Promise<WalrusUploadResult> {
  const publishers = getPublisherList();
  const errors: string[] = [];

  for (const publisher of publishers) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const url = `${publisher}/v1/blobs?epochs=${epochs}`;
      const res = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
        },
        body: Buffer.from(bytes),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`${publisher} -> HTTP ${res.status} ${errText.slice(0, 100)}`);
      }

      const data = (await res.json()) as WalrusPutResponse;
      const blobId =
        data.newlyCreated?.blobObject?.blobId || data.alreadyCertified?.blobId;
      const suiObjectId = data.newlyCreated?.blobObject?.id;

      if (!blobId) {
        throw new Error(`${publisher} -> Missing blobId in response`);
      }

      const aggregator = WALRUS_AGGREGATOR_URL.replace(/\/+$/, "");
      return {
        blobId,
        aggregatorUrl: `${aggregator}/v1/blobs/${encodeURIComponent(blobId)}`,
        publisherUsed: publisher,
        suiObjectId,
        sizeBytes: bytes.byteLength,
        epochs,
      };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(`All Walrus Testnet publishers failed: ${errors.join(" | ")}`);
}
