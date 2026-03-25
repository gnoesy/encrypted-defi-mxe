# encrypted-defi-mxe — Private Order Matching on Arcium

> Encrypted bid and ask prices matched inside Arcium MXE. Neither the Solana program nor the cluster ever sees plaintext order values — only the match result is revealed.

[![Solana Devnet](https://img.shields.io/badge/Solana-devnet-9945FF)](https://explorer.solana.com/address/AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7?cluster=devnet)
[![Arcium MXE](https://img.shields.io/badge/Arcium-MXE%20cluster%20456-00D4FF)](https://arcium.com)
[![Anchor](https://img.shields.io/badge/Anchor-0.32.1-orange)](https://anchor-lang.com)
[![arcium-client](https://img.shields.io/badge/arcium--client-0.9.3-blue)](https://www.npmjs.com/package/@arcium-hq/client)

---

## Deployed Program

| Network | Program ID |
|---|---|
| **Solana Devnet** | [`AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7`](https://explorer.solana.com/address/AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7?cluster=devnet) |
| MXE Cluster | offset `456` (Arcium devnet) |

---

## What It Does

`match_order` takes an encrypted bid price and an encrypted ask price, computes `bid + ask` (as a proxy for order matching logic) inside the MXE, and emits an encrypted `OrderMatchEvent`.

```
Trader A: encrypt(bid_price) with MXE pubkey
Trader B: encrypt(ask_price) with MXE pubkey
        │
        ▼
Solana: match_order instruction
        │  queue_computation — ciphertexts sent to cluster 456
        ▼
Arcium MXE
        │  computes order match logic on encrypted inputs
        │  result re-encrypted for caller
        ▼
Solana: match_order_callback
        │  emits OrderMatchEvent { result: [u8;32], nonce: [u8;16] }
        ▼
Caller decrypts → order match outcome
```

**Use case**: Dark pool trading where revealing bid/ask prices enables front-running. MXE ensures order matching is verifiable without price disclosure.

---

## Quick Start

```bash
git clone https://github.com/gnoesy/encrypted-defi-mxe
cd encrypted-defi-mxe
yarn install

# Run the order matching demo
ANCHOR_WALLET=~/.config/solana/devnet.json \
npx ts-node --transpile-only scripts/run_demo.ts
```

Expected output:
```json
{"event":"demo_start","program":"AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7"}
{"event":"order_submitted","bid":"encrypted","ask":"encrypted"}
{"event":"match_queued","sig":"...","explorer":"https://explorer.solana.com/tx/...?cluster=devnet"}
```

### First-Time Setup (circuit upload)

```bash
npx ts-node --transpile-only scripts/upload_circuit.ts
```

---

## ARCIS Circuit

`encrypted-ixs/src/lib.rs`:

```rust
pub struct OrderValues {
    pub bid: u8,
    pub ask: u8,
}

#[instruction]
pub fn match_order(input_ctxt: Enc<Shared, OrderValues>) -> Enc<Shared, u16> {
    let input = input_ctxt.to_arcis();
    let result = input.bid as u16 + input.ask as u16;
    input_ctxt.owner.from_arcis(result)
}
```

---

## On-chain Instructions

| Instruction | Description |
|---|---|
| `init_match_order_comp_def` | Register computation definition (run once) |
| `match_order` | Queue encrypted order with bid + ask ciphertexts |
| `match_order_callback` | MXE callback — emits `OrderMatchEvent { result, nonce }` |

---

## Project Structure

```
encrypted-defi-mxe/
├── programs/encrypted_defi/src/lib.rs   # Solana Anchor program
├── encrypted-ixs/src/lib.rs             # ARCIS circuit (order matching logic)
├── scripts/
│   ├── run_demo.ts                      # Demo: submit encrypted order
│   ├── init_comp_def.ts                 # Initialize computation definition
│   └── upload_circuit.ts               # Upload match_order.arcis to cluster
├── build/
│   └── match_order.arcis               # Compiled ARCIS circuit
├── Anchor.toml
└── Arcium.toml                          # cluster offset: 456
```

---

## Tech Stack

- **Solana** + Anchor 0.32.1
- **Arcium MXE** cluster 456 (devnet)
- **ARCIS** circuit DSL
- **x25519-RescueCipher** encryption
- **arcium-client 0.9.3**

---

## Related MXE Programs

| Program | Program ID |
|---|---|
| [hello-world-mxe](https://github.com/gnoesy/hello-world-mxe) | `3TysCyYXyWpqNXDnQiwA4C2KiMSxGmBbTJADtGwFVeLr` |
| [private-voting-mxe](https://github.com/gnoesy/private-voting-mxe) | `S43YKqU6x229PdY5oUssPoD2UgH4EDUvugYos6WxvDY` |
| [encrypted-voting-mxe](https://github.com/gnoesy/encrypted-voting-mxe) | `FoCgMmXj37JaMcbYrAnBDCWaaQE6FYzEBzMuAkXBZ7XF` |
| [encrypted-identity-mxe](https://github.com/gnoesy/encrypted-identity-mxe) | `3zYA4ykzGofqeH6m6aET46AQNgBVtEa2XotAVX6TXgBV` |

---

## Devnet Explorer

- [Program](https://explorer.solana.com/address/AmzMmGcKUqMWf57WPXhHBkE9QzrbXCc1emFK6hsVJTj7?cluster=devnet)
- [Deployer](https://explorer.solana.com/address/4Y8R73V9QpmL2oUtS4LrwdZk3LrPRCLp7KGg2npPkB1u?cluster=devnet)
