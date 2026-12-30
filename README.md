# n8n-nodes-transgreen

Community node for [n8n](https://n8n.io) connecting to [TransGreen](https://transgreen.io) — a neutral registry of timestamping and integrity. Seal a document or a bare SHA-256 fingerprint from any workflow, and let anyone verify the proof independently.

## What the proof is — and what it is not

Each certificate binds a SHA-256 fingerprint to a moment in time:

- an individual RFC 3161 timestamp token (non-qualified),
- inclusion in a **daily Merkle root** that is itself timestamped by a qualified trust service provider (eIDAS art. 41-42) and anchored on the Solana blockchain — each certificate linked to that qualified root by its Merkle inclusion proof.

The mathematics can be recomputed by anyone, locally: the Merkle path, the timestamp token, the on-chain anchor. Verification is free, public, and does not depend on us — it remains checkable even if we disappear.

What this attests: **existence and integrity of a fingerprint at a point in time**. What it does not attest: the truth of the content itself. These are technical attestations — a body of indicia freely assessed by courts (eIDAS art. 46) — not a notary's or bailiff's report, and not a substitute for one where the law requires it.

A real execution of this exact node, verifiable by anyone:
[`TRV-E3B0C44298FC` — verification page](https://transgreen.io/c/TRV-E3B0C44298FC)

## Privacy-first by design

Certifying a fingerprint is enough: the 32 bytes leave your infrastructure, the file never does. The service is worldwide — the proof travels, your data does not have to.

## Operations

| Operation | What it does |
|---|---|
| **Seal a Document** | Certifies a complete file (n8n binary input) |
| **Seal a Fingerprint** | Certifies a SHA-256 hash only — the file stays with you |
| **Verify a Certificate** | Checks a certificate by ID — free, no account needed |
| **Get a Certificate** | Full details of one of your certificates |
| **Sign the Registry** | Leaves a sealed review bound to a real certificate — proofs, not stars |
| **Credits Balance** | Returns your account balance |
| **List Certificates** | Lists your recent certificates |

## Installation

### In n8n (community nodes)

Settings → Community nodes → Install → `n8n-nodes-transgreen`

### Manual / self-hosted

```bash
npm install n8n-nodes-transgreen
```

## Credentials

The node authenticates with an API key (`tgk_…`) sent as the `X-API-Key` header.

### Creating your key

1. Go to [transgreen.io](https://transgreen.io) and sign in with your email — a one-time link is sent to your inbox, no password needed.
2. Open the **API** section of your account.
3. Create a key — it starts with `tgk_`. Copy it immediately: it is shown only once.
4. Keys are free to create. Verification is free for everyone, forever; sealing consumes credits (see pricing on the site).

### Wiring it in n8n

1. In n8n, open **Credentials → Add credential** and search for **TransGreen API**.
2. Paste the `tgk_…` key into the **API Key** field and save.
3. n8n tests the credential automatically against `GET /v1/credits` — a green check means the key is live.

## Workflow templates

Ready-to-import workflows live in [`templates/`](templates/) — starting with the **daily evidence log**: seal your entire day of documents with a single Merkle-root seal, files never leaving your server.

## Example workflow — seal a file from disk

A complete, minimal run: read a file, hash it locally, seal the fingerprint. The file itself never leaves your infrastructure.

1. **Read Binary File** node — set *File Path* to `/tmp/contract.pdf`. The file lands in the binary property `data`.
2. **Crypto** node — *Operation*: `SHA-256`, *Value*: the binary input. This outputs the 64-character hex fingerprint in the item.
3. **TransGreen** node — configure:
   - *Resource*: `Document`
   - *Operation*: `Seal a Fingerprint`
   - *SHA-256 Fingerprint*: `{{ $json.sha256 }}` (adapt to the output field of your Crypto node)
   - Optionally, in *Additional Fields → Document Name*: `contract.pdf` — an indicative label only, never the content.
4. Execute the workflow.

Typical output item:

```json
{
  "success": true,
  "certificate": {
    "cert_id": "TRV-1A2B3C4D5E6F",
    "document_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "captured_at": "2026-12-18T14:05:18.331259+00:00",
    "anchored": true,
    "solana_tx": "5MsGsyUsDBufVunASbUiwrNS6XJWY5iBKxEivEqSAvRL2sADFfsT7LE4QFN22diWSRqcydg2Qgbt5stjF6J63VaP",
    "explorer_url": "https://solscan.io/tx/5MsGsyUsDBufVunASbUiwrNS6XJWY5iBKxEivEqSAvRL2sADFfsT7LE4QFN22diWSRqcydg2Qgbt5stjF6J63VaP",
    "tsa": "rfc3161"
  }
}
```

Anyone can now check the proof — no account, no key — either at `https://transgreen.io/c/TRV-1A2B3C4D5E6F` or with the **Verify** operation of this same node. To seal the complete file instead of its fingerprint, pick *Operation*: `Seal a Document` and point the *Binary Property* at `data` — no Crypto node needed.
## Compatibility

Tested with n8n 2.29.x self-hosted. Usable as an AI tool in agent workflows.

## The same engine, open to machines

- REST API: `https://transgreen.io/v1` — the interface this node uses (`POST /v1/seal/document`, `POST /v1/seal/hash`, `GET /v1/certificates/{id}`, `POST /v1/certificates/{id}/rating`, `GET /v1/credits`)
- MCP endpoint: `https://transgreen.io/mcp` — listed in the official MCP Registry as `io.transgreen/glocal`
- Trust methodology: [transgreen.io/trust.html](https://transgreen.io/trust.html)
- Machine-readable documentation: [transgreen.io/llms.txt](https://transgreen.io/llms.txt)

## License

MIT
