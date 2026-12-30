import { NextResponse } from "next/server";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { fromBase64, toBase64 } from "@mysten/sui/utils";
import { SUI_RPC_URL } from "@/lib/sui-config";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bytes?: string;
      signature?: string;
    };

    if (!body.bytes || !body.signature) {
      return NextResponse.json(
        { ok: false, error: "Missing signed transaction bytes or signature." },
        { status: 400 }
      );
    }

    const client = new SuiGrpcClient({
      network: "testnet",
      baseUrl: SUI_RPC_URL,
    });

    const res = await client.executeTransaction({
      transaction: fromBase64(body.bytes),
      signatures: [body.signature],
      include: {
        effects: true,
        bcs: true,
      },
    });

    const txResult =
      res.$kind === "Transaction" ? res.Transaction : res.FailedTransaction;

    if (!txResult || !txResult.digest) {
      return NextResponse.json(
        { ok: false, error: "Sui Testnet gRPC returned an empty transaction result." },
        { status: 502 }
      );
    }

    if (res.$kind === "FailedTransaction" || !txResult.status?.success) {
      const errObj = txResult.status?.error as
        | { message?: string }
        | string
        | undefined;
      const errMsg =
        typeof errObj === "string"
          ? errObj
          : errObj?.message || "Transaction failed on Sui Testnet.";
      return NextResponse.json(
        {
          ok: false,
          digest: txResult.digest,
          error: errMsg,
        },
        { status: 400 }
      );
    }

    const effectsBcs = txResult.effects?.bcs;
    const effectsBase64 =
      effectsBcs instanceof Uint8Array
        ? toBase64(effectsBcs)
        : typeof effectsBcs === "string"
          ? effectsBcs
          : "";

    return NextResponse.json({
      ok: true,
      digest: txResult.digest,
      effects: effectsBase64,
      bytes: body.bytes,
      signature: body.signature,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: msg || "Failed to execute transaction on Sui Testnet gRPC." },
      { status: 502 }
    );
  }
}
