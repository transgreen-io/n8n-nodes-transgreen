# Workflow templates

Ready-to-import n8n workflows built on the TransGreen node.

## Daily evidence log — `daily-evidence-log.json`

**Prove every document your business produces in a day — with a single daily seal.**

Each evening, the workflow:

1. reads every file dropped in your inbox folder,
2. computes each SHA-256 fingerprint **locally** — files never leave your server,
3. builds a Merkle tree over all fingerprints,
4. seals **only the root** — 32 bytes — with TransGreen (qualified eIDAS-timestamped daily root, Solana anchor, 10-year WORM retention),
5. writes a JSON manifest next to your files, with the Merkle proof path of every single document.

One seal per day, whatever the volume: 3 documents or 3,000. Any piece remains individually verifiable, forever, by anyone — free, without an account — by recomputing its hash and walking its proof path to the sealed public root.

### Cost model — you hold the key, you hold the root

The workflow runs with **your own TransGreen API key and your own credits**. The economics follow the mathematics:

- Hashing is **local and free** — 3 documents or 3,000, your server does the work, nothing leaves it.
- Only the **Merkle root** — 32 bytes — is sealed: **1 credit per run**, whatever the batch size. The cost depends on the number of roots, never on the volume of documents.
- One run per day ≈ **30 credits per month** — a full daily evidence chain for the price of the entry-level credit pack.
- Your schedule, your folder, your tree: the root is yours, sealed under your account, verifiable by anyone you share the certificate with.

### Install

1. **Prepare the folders** on your n8n host. n8n v2 restricts file access to `/home/node/.n8n-files` by default:
   ```
   mkdir -p /home/node/.n8n-files/incoming /home/node/.n8n-files/archives
   ```
   (If you self-host in Docker, mount a volume there so the folders survive container recreation — or set `N8N_RESTRICT_FILE_ACCESS_TO` to your own path and adapt the two path parameters in the workflow.)
2. **Import the workflow**: in n8n, `⋯` menu → *Import from File* → select `daily-evidence-log.json`.
3. **Attach your TransGreen credential** on the « Sceller la racine » node (API key from [transgreen.io](https://transgreen.io) — sealing costs 1 credit per run).
4. **Adapt** the schedule (default 23:00) and the folders if needed.
5. **Activate** the workflow — or test it first with *Execute workflow* and a few files dropped in `incoming/`.

### Verify the result

After a run, open the archive manifest: each piece carries its SHA-256 and its Merkle proof path. Recompute a file hash locally (`sha256sum fichier`), walk the path, compare with the root shown on the public certificate page `https://transgreen.io/c/TRV-…`. The mathematics is checkable by anyone — that is the point.

### Self-hosting notes (learned the hard way)

- **n8n v2, filesystem binary mode**: never rely on `binary.data` in Code nodes — it holds a placeholder, not the content. This template correctly uses `helpers.getBinaryDataBuffer()`, which works whatever the storage mode.
- File access is restricted by default: paths must live under the allowed directory (`/home/node/.n8n-files`), symlinks are followed and rejected outside it.
- Rotate or empty the inbox after sealing (e.g. move files to a dated folder) — otherwise the same pieces are resealed every night. A simple `mv` step or external cron is enough.
