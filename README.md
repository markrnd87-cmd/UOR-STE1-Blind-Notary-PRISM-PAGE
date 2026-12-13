# UOR Layer-0 Blind Notary & UOR-STE1 Console

**Unified Stage-0a Unicode 17.0.0 + Stage-0b UOR-STE1 lexical admission boundary with 4-link causal $\kappa$-chain DSSE blind notarization and native [Prism Console](https://prism.uor.foundation/) interoperability.**

This project merges two foundational Layer-0 operations—**UOR-STE1** (deterministic Simplified Technical English admission for MCP manifests and tool contracts) and **UOR-ADDR Blind Notary** (canonical `SurfaceEnvelopeV2` projection and blind cryptographic notarization)—into a single fail-closed TypeScript/React kernel, Express **Streamable HTTP MCP** server (`mcp.streamable-http.v1`), and Prism Console web application.

---

## Key Capabilities

- **Unified Layer-0 Admission Pipeline (`Stage-0a` $\rightarrow$ `Stage-0b` $\rightarrow$ `Stage-1/2` $\rightarrow$ `Stage-3`)**:
  - **Stage-0a (Ranks 0–7)**: Deterministic Unicode 17.0.0 validation across raw UTF-8 bytes, unpaired surrogates, noncharacters, NFC normalization, default-ignorables/ZWJ, bidirectional controls, variation selectors, and forbidden control characters.
  - **Stage-0b (Ranks 8–13)**: Pinned closed-lexicon Simplified Technical English (`UOR-STE1`) enforcement covering lexicon pinning (`kappa_lexicon`), unresolved `Kept as-is:` escape hatches, closed-vocabulary membership, `Noun ∩ Verb = ∅` POS disjointness, max-3 consecutive noun clusters, banned ambiguous contract verbs, clause word limits (20 procedural / 25 descriptive), and active-voice checks.
  - **Blind Telemetry (`Redacted::Withheld`)**: Refusals and `HostEffectRecord` audit logs never leak raw rejected prose, offending tokens, or scalar excerpts.
  - **4-Link Causal $\kappa$-Chain & DSSE Blind Notarization**: Projects admitted manifests into transport-stripped RFC 8785 JCS `SurfaceEnvelopeV2`, wraps an `in-toto` v1 statement, and signs a **DSSE v1 PAE** envelope (`Ed25519`, with automatic `ECDSA-P256` WebCrypto fallback) anchored to a C2SP-style checkpoint.
- **100% Offline Receipt Verifier**: Verifies DSSE signatures, `in-toto` statement digests, C2SP checkpoint roots, pinned `kappa_lexicon` bindings, and optional raw-manifest Stage-0a/0b replay entirely offline.
- **Dedicated UOR-STE1 Page, Lexicon & Webtool (`#uor-ste1` / `uor://uor/ste1`)**:
  - Plain-language specification, full Ranks 0–13 rulebook, and searchable/exportable **183-stem** pinned closed lexicon (`uor.ste1.core+mcp.layer0` `v1.2.0`).
  - Live **STE1 Clause Validator & POS Tokenizer** webtool with instant Stage-0a/0b diagnostics and direct `POST /mcp` execution.
  - One-click Prism Console policy/harness JSON exports and downloadable AI agent **`SKILL.md`** (`/api/ste1/skill.md`).
- **Prism Console Native Integration**:
  - Compatible with [`https://prism.uor.foundation/`](https://prism.uor.foundation/) via live `#uor-model` upstream sync, `/.well-known/uor-prism-page.json`, `uor.browser.mcp` `MessageChannel` RPC, `BroadcastChannel('uor-prism-console')`, `postMessage` host synchronization, and `uor://` URI navigation.

---

## Architecture & Pipeline Flow

```text
Raw MCP Manifest (tools/list JSON)
  │
  ▼
[Stage-0a: Unicode 17.0.0 Gate]  ──(Ranks 0..7)──▶ BlindRefusal (diagnostic: "Redacted::Withheld")
  │  (UTF-8, Surrogates, Nonchars, NFC, Ignorables, Bidi, VS, Controls)
  ▼
[Stage-0b: UOR-STE1 Gate]        ──(Ranks 8..13)─▶ BlindRefusal (diagnostic: "Redacted::Withheld")
  │  (Pinned kappa_lexicon, No "Kept as-is:", Closed Lexicon, POS Disjoint,
  │   Max-3 Noun Run, No Banned Verbs, 20/25 Word Cap, Active Voice Only)
  ▼
[Stage-1/2: SurfaceEnvelopeV2]   ──▶ Strip _meta/transport, NFC normalize, sort tools by UTF-8 name,
  │                                  embed admission_profile + lexicon_kappa -> kappa_manifest (JCS)
  ▼
[Stage-3: Blind Notary Receipt]  ──▶ in-toto v1 Statement -> kappa_invocation (JCS)
                                 ──▶ DSSE v1 PAE Sign (Ed25519 / ECDSA-P256) -> kappa_receipt (JCS)
                                 ──▶ C2SP Checkpoint (rootHash = kappa_receipt)
```

### 4-Link Causal $\kappa$-Chain

Every admitted manifest mints four deterministic RFC 8785 JCS SHA-256 commitments (`sha256:<64-hex>`):

1. **`kappa_lexicon`**: JCS SHA-256 digest of the sorted pinned lexicon entries and banned contract verbs (`NULL_KAPPA` under `UnicodeStrictV1`).
2. **`kappa_manifest`**: JCS SHA-256 digest of `SurfaceEnvelopeV2` (`uor_mcp_surface_v: 2`, `admission_profile`, `lexicon_kappa`, canonical `tools[]`).
3. **`kappa_invocation`**: JCS SHA-256 digest of the `https://in-toto.io/Statement/v1` predicate binding both `uor:mcp:surface_envelope_v2` and `uor:ste1:lexicon_bundle`.
4. **`kappa_receipt`**: JCS SHA-256 digest of the signed `DsseEnvelope` (`rootHash` of the `C2spCheckpoint`).

---

## Refusal Precedence & Formal Claims

Refusal evaluation is strictly total and deterministic: across Stage-0a and Stage-0b, the pipeline **always fails closed with the lowest triggered rank** (`0..13`).

| Rank | Stage | Refusal Code | Claim ID(s) | Condition Enforced |
| :--- | :--- | :--- | :--- | :--- |
| `0` | Stage-0a | `NotUtf8` | `UR-08` | Invalid UTF-8 byte sequence prior to decoding |
| `1` | Stage-0a | `SurrogateScalar` | `UR-08` | Unpaired UTF-16 high/low surrogate code unit |
| `2` | Stage-0a | `NoncharacterScalar` | `UR-08` | Unicode noncharacter scalar (`U+FDD0..U+FDEF`, `..FFFE`, `..FFFF`) |
| `3` | Stage-0a | `NotNfc` | `UR-08` | Non-NFC decomposed sequence (inspected across tool `name`, `description`, `inputSchema`) |
| `4` | Stage-0a | `DefaultIgnorable` | `UR-08` | Default-ignorable / zero-width scalars (allows emoji ZWJ `U+200D` only under `Ste1RgiAwareV1`) |
| `5` | Stage-0a | `BidiControl` | `UR-08`, `SR-06` | Bidirectional control characters (`U+061C`, `U+200E..200F`, `U+202A..202E`, `U+2066..2069`) |
| `6` | Stage-0a | `DisallowedVariationSelector` | `UR-08` | Variation selectors outside allowed emoji presentation (`U+FE0F` under `Ste1RgiAwareV1`) |
| `7` | Stage-0a | `ForbiddenControl` | `UR-08` | C0/DEL/C1 controls excluding LF (`0x0A`), CR (`0x0D`), and TAB (`0x09`) |
| `8` | Stage-0b | `UnpinnedLexicon` | `SR-01`, `SR-07` | Missing or invalid `sha256:` `kappa_lexicon` digest |
| `9` | Stage-0b | `UnresolvedEscapeHatch` | `SR-03` | Surviving `Kept as-is:` authoring marker in Layer-0 input |
| `10` | Stage-0b | `UnknownLexeme` | `SR-01` | Non-numeric word absent from the pinned closed lexicon |
| `11` | Stage-0b | `PosViolation` | `SR-02` | `Noun ∩ Verb ≠ ∅` lexicon collision or $> 3$ consecutive nouns/technical names |
| `12` | Stage-0b | `BannedContractVerb` | `SR-04` | Ambiguous modal/contract verb (`ensure`, `ensures`, `ensured`, `ensuring`, `should`, `may`, `might`, `could`, `would`, `ought`) |
| `13` | Stage-0b | `StructuralSteViolation` | `SR-05` | Clause exceeds 20 words (procedural) or 25 words (descriptive), empty clause, or passive voice (`be` + `-ed`/`-en`) |

Formal claim definitions and normative authorities (`A-UNICODE-17`, `A-RFC8785-JCS`, `A-ASD-STE100`, `A-INTOTO-DSSE-C2SP`, `A-PRISMPM-ARCH`) are indexed in [`model/claims.toml`](./model/claims.toml), [`model/authorities.toml`](./model/authorities.toml), and [`lexlean.toml`](./lexlean.toml).

---

## Admission Profiles

| Profile | Stage-0a Unicode Gate | Stage-0b STE1 Gate | Notes |
| :--- | :--- | :--- | :--- |
| `Ste1StrictV1` *(default)* | Strict (no ZWJ / VS exceptions) | Enforced (Ranks 8–13) | Recommended production Layer-0 contract profile |
| `Ste1RgiAwareV1` | Allows RGI emoji `U+200D` ZWJ & `U+FE0F` | Enforced (Ranks 8–13) | Permits RGI emoji sequences while maintaining full STE1 enforcement |
| `UnicodeStrictV1` | Strict (Ranks 0–7) | Bypassed (`Bypassed_UnicodeStrictV1`) | Legacy/non-STE manifests; pins `NULL_KAPPA` in `SurfaceEnvelopeV2` |

---

## Streamable HTTP MCP Server & Discovery Endpoints

The Express server (`server.ts`) implements **`mcp.streamable-http.v1`** (supporting MCP protocol versions `2025-11-25`, `2025-06-18`, and `2025-03-26`) with permissive CORS for Prism Console integration.

### HTTP Routes

| Method & Path | Purpose |
| :--- | :--- |
| `GET /.well-known/uor-prism-page.json` | Machine-readable Prism Console page manifest (`layer0-notary`), subroutes, `kappa_lexicon`, tools, and resources |
| `GET /.well-known/oauth-protected-resource` | Protected resource metadata referencing Prism Console authorization servers and `uor:layer0:*` scopes |
| `GET /mcp` | Endpoint capability descriptor (`mcp.streamable-http.v1`, tools, resources, `kappa_lexicon`) |
| `POST /mcp` | JSON-RPC 2.0 Streamable HTTP MCP dispatcher (supports single requests, batches, and `notifications/initialized`) |
| `GET /api/ste1/skill.md` | Live generated AI agent `SKILL.md` (`text/markdown`) embedding the active `kappa_lexicon` and hard rules |
| `GET /api/ste1/lexicon.json` | Full Prism STE1 policy artifact, Ranks 0–13 rule catalog, and all 183 pinned lexicon entries |
| `GET /api/prism/upstream` | Live probe aggregating `#uor-model`, `/mcp`, and IPFS/IPNS gateway status from `https://prism.uor.foundation/` |

### MCP Tools (`tools/list`)

1. **`admit_layer0_manifest`** — Runs Stage-0a, Stage-0b, `SurfaceEnvelopeV2` JCS projection, and 4-link DSSE notarization on a `tools/list` manifest.
2. **`verify_layer0_receipt`** — Runs offline verification on a `NotarizedLayer0Bundle` (plus optional `rawManifest` replay).
3. **`inspect_pinned_lexicon`** — Returns `kappa_lexicon`, entry count, `SR-02` `posDisjoint` proof status, banned contract verbs, and optional entries.
4. **`run_layer0_conformance`** — Executes all 9 Golden Vectors and 12 Anti-Vacuity Planted-Defect Drills (`PD-01..PD-12`).
5. **`get_workspace`** — Returns Prism Console compatible workspace metadata for `uor://uor/layer0-notary`.
6. **`validate_ste1_clause`** — Validates draft prose or a tool description against Ranks 0–13, returning per-token POS tags, clause word counts/limits, noun-run lengths, and passive-voice flags.
7. **`get_ste1_lexicon_and_rules`** — Returns the complete Ranks 0–13 rulebook, pinned lexicon stems, banned verbs, Prism integration artifact, and `SKILL.md`.

### MCP Resources (`resources/list`)

- `uor://uor/layer0-notary` (`application/json`) — Prism Console page descriptor
- `uor://uor/layer0-notary/lexicon` (`application/json`) — Pinned closed STE1 lexicon summary & banned verbs
- `uor://uor/layer0-notary/claims` (`application/json`) — Formal claims (`UR-08`, `SR-01..SR-08`) & precedence summary
- `uor://uor/ste1` (`application/json`) — UOR-STE1 specification, Prism integration artifact, and rule catalog
- `uor://uor/ste1/skill` (`text/markdown`) — Complete AI agent `SKILL.md`

### Example MCP Requests (`curl`)

**1. Validate a draft tool description via `validate_ste1_clause`:**

```bash
curl -sS -X POST http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Mcp-Protocol-Version: 2025-11-25' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "validate_ste1_clause",
      "arguments": {
        "text": "This tool reads the pinned content-addressed artifact from local storage. It verifies the sha256 digest before returning the payload.",
        "profile": "Ste1StrictV1"
      }
    }
  }'
```

**2. Admit and notarize an MCP `tools/list` manifest:**

```bash
curl -sS -X POST http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Mcp-Protocol-Version: 2025-11-25' \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "admit_layer0_manifest",
      "arguments": {
        "profile": "Ste1StrictV1",
        "manifest": {
          "tools": [
            {
              "name": "read_artifact",
              "description": "This tool reads the pinned content-addressed artifact from local storage.",
              "inputSchema": { "type": "object", "properties": {} }
            }
          ]
        }
      }
    }
  }'
```

---

## Console Routes & Browser Bridge

The UI implements the **Prism Console** shell (`src/components/PrismConsoleShell.tsx`) with theme synchronization (`auto`, `light`, `dark`, `high-contrast`), `uor://` URI resolution, suite switching, `BroadcastChannel('uor-prism-console')`, `postMessage`, and `uor.browser.mcp` `MessageChannel` RPC:

| View | URL Hash | `uor://` Resource URI |
| :--- | :--- | :--- |
| Admission Pipeline Workbench | `#layer0-notary` | `uor://uor/layer0-notary` |
| UOR-STE1 Spec, Lexicon, Validator & Skill | `#uor-ste1` | `uor://uor/ste1` / `uor://uor/ste1/skill` |
| Offline DSSE & Chain Verifier | `#layer0-verifier` | `uor://uor/layer0-notary/verifier` |
| Pinned Lexicon Inspector & Editor | `#layer0-lexicon` | `uor://uor/layer0-notary/lexicon` |
| Golden Vectors & Conformance Drills | `#layer0-conformance` | `uor://uor/layer0-notary/conformance` |
| Prism Page Manifest & Bridge | `#layer0-integration` | `uor://uor/layer0-notary/integration` |

---

## Getting Started

### Prerequisites

- **Node.js** `22.x` or later (uses Web Crypto API `Ed25519` / `ECDSA-P256` and native ESM support)
- **npm** (or compatible package manager)

### Installation & Local Development

```bash
# Install dependencies
npm install

# Start the Express + Vite development server on http://0.0.0.0:3000
npm run dev
```

### Production Build & Start

```bash
# Type-check with TypeScript
npm run lint

# Build the client bundle into dist/
npm run build

# Serve production dist/ + Streamable HTTP MCP endpoints on port 3000 (or $PORT)
NODE_ENV=production npm start
```

### Environment Variables

See [`.env.example`](./.env.example). Optional runtime variables:

- `PORT` — HTTP server port (defaults to `3000`)
- `APP_URL` — Public base URL when deployed behind a proxy
- `GEMINI_API_KEY` — Runtime platform environment placeholder (not required by the deterministic Layer-0 kernel)

---

## Testing & Verification

### Unit Test Suites

Run the pure kernel, STE1 analyzer, and MCP dispatcher unit tests with Node's native test runner via `tsx`:

```bash
npx tsx --test \
  src/kernel/kernel.test.ts \
  src/kernel/ste1Analyzer.test.ts \
  src/prism/mcpDispatcher.test.ts
```

### Golden Vectors & Anti-Vacuity Drills (`PD-01..PD-12`)

The kernel ships with **9 Golden Vectors** (`STE1-VEC-01..07`, `UNI-VEC-08..09`) and **12 Planted-Defect Drills** (`PD-01..PD-12`, mapped in [`TEMPLATE-VERIFICATION.md`](./TEMPLATE-VERIFICATION.md)) verifying that Stage-0a precedence, Stage-0b rules, `kappa_lexicon` binding, DSSE tampering checks, and `Redacted::Withheld` telemetry invariants cannot silently regress. You can run them directly in the UI (`#layer0-conformance`) or via MCP (`tools/call` -> `run_layer0_conformance`).

---

## Repository Structure

```text
.
├── .env.example                       # Environment template
├── TEMPLATE-VERIFICATION.md           # Planted-defect verification mapping (PD-01..PD-12)
├── index.html                         # SPA HTML entry point
├── lexlean.toml                       # LexLean package & verified entrypoint manifest
├── metadata.json                      # Application metadata & capabilities
├── model/
│   ├── authorities.toml               # Normative standards (Unicode 17.0.0, RFC 8785, STE100, DSSE)
│   └── claims.toml                    # Formal safety/security claims (UR-08, SR-01..SR-08)
├── package.json                       # Scripts (dev, build, start, lint) & dependencies
├── server.ts                          # Express Streamable HTTP MCP server + /api/ste1/* + Vite/static serving
├── tsconfig.json                      # TypeScript configuration
├── vite.config.ts                     # Vite + Tailwind CSS v4 configuration
└── src/
    ├── App.tsx                        # Root routing, theme/scope sync, and Prism bridge lifecycle
    ├── index.css                      # Tailwind CSS entrypoint & Prism Console theme tokens
    ├── main.tsx                       # React 19 mount
    ├── kernel/
    │   ├── crypto.ts                  # RFC 8785 JCS canonicalization, SHA-256 kappa, DSSE PAE Ed25519/P-256
    │   ├── kernel.test.ts             # Layer-0 admission, blind telemetry, and offline verifier tests
    │   ├── lexicon.ts                 # Pinned uor.ste1.core+mcp.layer0 lexicon (183 stems) & compiler
    │   ├── notaryPipeline.ts          # Unified Stage-0a -> Stage-0b -> SurfaceEnvelopeV2 -> DSSE pipeline
    │   ├── ste1Analyzer.test.ts       # Token POS classification, noun-run, and passive-voice tests
    │   ├── ste1Analyzer.ts            # Interactive STE1 clause tokenizer & rule diagnostics engine
    │   ├── steGate.ts                 # Stage-0b fail-closed STE1 evaluator (Ranks 8–13)
    │   ├── types.ts                   # Core Layer-0 types, refusal ranks, and blind telemetry contracts
    │   ├── unicodeGate.ts             # Stage-0a Unicode 17.0.0 evaluator (Ranks 0–7)
    │   └── vectorsAndDrills.ts        # 9 Golden Vectors & PD-01..PD-12 anti-vacuity drills
    ├── prism/
    │   ├── mcpDispatcher.test.ts      # Streamable HTTP MCP JSON-RPC tool/resource unit tests
    │   ├── mcpDispatcher.ts           # JSON-RPC 2.0 MCP server dispatcher (7 tools, 5 resources)
    │   ├── prismBridge.ts             # uor.browser.mcp, BroadcastChannel, postMessage, & upstream probe
    │   └── ste1SkillDoc.ts            # Ranks 0–13 rule catalog, SKILL.md generator, & policy artifact
    ├── pages/
    │   ├── Layer0NotaryPage.tsx       # Primary console page router across all 6 Layer-0 views
    │   └── UorSte1Page.tsx            # UOR-STE1 explanation, rulebook, lexicon, validator, & skill UI
    └── components/
        ├── AdmissionWorkbench.tsx     # Interactive Stage-0a/0b manifest admission & DSSE notarizer
        ├── ConformanceDrillsView.tsx  # Golden Vectors & PD-01..PD-12 conformance runner UI
        ├── OfflineVerifierView.tsx    # Offline DSSE signature & 4-link kappa-chain verifier UI
        ├── PinnedLexiconView.tsx      # Pinned lexicon browser, stem tester, & custom extension editor
        ├── PrismConsoleShell.tsx      # Prism Console header, suite switcher, uor:// bar, & rail
        └── PrismIntegrationView.tsx   # Live https://prism.uor.foundation/ sync & MCP tester UI
```

---

## Reference Ecosystem

- **Prism Console**: [`https://prism.uor.foundation/`](https://prism.uor.foundation/)
- **UOR Foundation**: [Template](https://github.com/UOR-Foundation/template) · [PrismPM](https://github.com/UOR-Foundation/prismpm) · [LexLean](https://github.com/UOR-Foundation/lexlean) · [UOR Framework](https://github.com/UOR-Foundation/uor-framework)
- **Original Layer-0 Project Repositories**: [`UOR-STE1`](https://github.com/markrnd87-cmd/UOR-STE1) · [`UOR-ADDR-Blind-Notary-`](https://github.com/markrnd87-cmd/UOR-ADDR-Blind-Notary-)

## License

Dual-licensed under **MIT OR Apache-2.0** (see [`lexlean.toml`](./lexlean.toml)).
