/**
 * encrypted-defi-mxe demo
 * Private order matching — encrypted bid and ask submitted to Arcium MXE
 * Neither price is revealed during matching
 *
 * Usage:
 *   ANCHOR_WALLET=~/.config/solana/devnet.json npx ts-node --transpile-only scripts/run_demo.ts
 */
import * as anchor from "@coral-xyz/anchor";
import { PublicKey, Keypair } from "@solana/web3.js";
import { randomBytes } from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  getArciumEnv,
  getCompDefAccOffset,
  RescueCipher,
  getMXEPublicKey,
  getMXEAccAddress,
  getMempoolAccAddress,
  getCompDefAccAddress,
  getExecutingPoolAccAddress,
  getComputationAccAddress,
  getClusterAccAddress,
  x25519,
} from "@arcium-hq/client";

const PROGRAM_ID = new PublicKey("AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7");

function log(event: string, data: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ event, ...data, ts: new Date().toISOString() }));
}

async function main() {
  process.env.ARCIUM_CLUSTER_OFFSET = "456";

  const walletPath = process.env.ANCHOR_WALLET || `${os.homedir()}/.config/solana/devnet.json`;
  const conn = new anchor.web3.Connection(
    process.env.ANCHOR_PROVIDER_URL || "https://api.devnet.solana.com",
    "confirmed"
  );
  const owner = Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(fs.readFileSync(walletPath).toString()))
  );
  const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(owner), {
    commitment: "confirmed", skipPreflight: true,
  });
  anchor.setProvider(provider);

  const idl = JSON.parse(fs.readFileSync(path.join(__dirname, "../target/idl/encrypted_defi.json"), "utf-8"));
  const program = new anchor.Program(idl, provider) as anchor.Program<any>;
  const arciumEnv = getArciumEnv();

  log("demo_start", {
    program: PROGRAM_ID.toString(),
    wallet: owner.publicKey.toString(),
    description: "Private order matching — bid/ask encrypted, matched in MXE without price disclosure",
  });

  const privKey = x25519.utils.randomPrivateKey();
  const pubKey = x25519.getPublicKey(privKey);
  const mxePubKey = await getMXEPublicKey(conn, arciumEnv.arciumClusterOffset);

  // Simulate order book: buyer bids 80, seller asks 75 → match
  const bid = Math.floor(Math.random() * 50) + 70;  // 70-120
  const ask = Math.floor(Math.random() * 50) + 50;  // 50-100

  log("order_submitted", {
    bid: "encrypted",
    ask: "encrypted",
    note: `Actual values (bid=${bid}, ask=${ask}) never sent to chain in plaintext`,
  });

  const nonce = BigInt("0x" + randomBytes(16).toString("hex"));
  const sharedSecret = x25519.getSharedSecret(privKey, mxePubKey);
  const cipher = new RescueCipher(sharedSecret);
  const enc_bid = cipher.encrypt([BigInt(bid)], nonce);
  const enc_ask = cipher.encrypt([BigInt(ask)], nonce + 1n);

  const computationOffset = BigInt("0x" + randomBytes(8).toString("hex"));
  const clusterOffset = arciumEnv.arciumClusterOffset;

  try {
    const sig = await program.methods
      .matchOrder(
        computationOffset,
        Array.from(enc_bid[0]),
        Array.from(enc_ask[0]),
        Array.from(pubKey),
        nonce
      )
      .accountsPartial({
        payer: owner.publicKey,
        mxeAccount: getMXEAccAddress(PROGRAM_ID),
        mempoolAccount: getMempoolAccAddress(clusterOffset),
        executingPool: getExecutingPoolAccAddress(clusterOffset),
        computationAccount: getComputationAccAddress(clusterOffset, computationOffset),
        compDefAccount: getCompDefAccAddress(
          PROGRAM_ID,
          Buffer.from(getCompDefAccOffset("match_order")).readUInt32LE()
        ),
        clusterAccount: getClusterAccAddress(clusterOffset),
      })
      .rpc({ skipPreflight: true, commitment: "confirmed" });

    log("match_queued", {
      sig,
      explorer: `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
      note: "Order queued in MXE cluster 456. Match result emitted as OrderMatchEvent.",
    });
  } catch (e: any) {
    log("match_fail", { message: e.message || String(e), raw: JSON.stringify(e) });
    process.exit(1);
  }
}

main().catch(e => {
  console.error(JSON.stringify({ event: "fatal", message: e.message }));
  process.exit(1);
});
