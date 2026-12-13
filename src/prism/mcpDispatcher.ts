import {
  type EphemeralNotaryKeypair,
  generateNotaryKeypair,
} from '../kernel/crypto.ts';
import { compilePinnedLexicon, CORE_STE1_LEXICON_SPEC } from '../kernel/lexicon.ts';
import {
  runLayer0AdmissionAndNotarize,
  verifyNotarizedBundleOffline,
} from '../kernel/notaryPipeline.ts';
import type {
  AdmissionProfile,
  NotarizedLayer0Bundle,
  PinnedLexiconBundle,
  RawMcpManifest,
} from '../kernel/types.ts';
import {
  runAllGoldenVectors,
  runPlantedDefectDrills,
} from '../kernel/vectorsAndDrills.ts';
import { analyzeSte1Text } from '../kernel/ste1Analyzer.ts';
import {
  buildPrismSte1PolicyArtifact,
  buildSte1SkillMarkdown,
  STE1_RULE_CATALOG,
} from './ste1SkillDoc.ts';

export const SUPPORTED_MCP_PROTOCOL_VERSIONS = [
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
] as const;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface PrismMcpContext {
  lexicon: PinnedLexiconBundle;
  keypair: EphemeralNotaryKeypair;
  treeSize: number;
  originUrl?: string;
}

export const PRISM_LAYER0_TOOLS = [
  {
    name: 'admit_layer0_manifest',
    description:
      'Runs Stage-0a Unicode 17.0.0 checks (Ranks 0-7), Stage-0b STE1 lexical/syntactic admission (Ranks 8-13), SurfaceEnvelope v2 JCS projection, and 4-link DSSE Ed25519 notarization.',
    inputSchema: {
      type: 'object',
      properties: {
        manifest: {
          type: 'object',
          description: 'MCP tools/list manifest JSON with a top-level tools array.',
        },
        profile: {
          type: 'string',
          enum: ['Ste1StrictV1', 'Ste1RgiAwareV1', 'UnicodeStrictV1'],
          default: 'Ste1StrictV1',
        },
      },
      required: ['manifest'],
    },
  },
  {
    name: 'verify_layer0_receipt',
    description:
      'Offline verification of a NotarizedLayer0Bundle DSSE v1 PAE signature, C2SP checkpoint root, 4-link causal kappa-chain, and optional raw manifest replay.',
    inputSchema: {
      type: 'object',
      properties: {
        bundle: { type: 'object' },
        rawManifest: { type: 'object' },
      },
      required: ['bundle'],
    },
  },
  {
    name: 'inspect_pinned_lexicon',
    description:
      'Returns the content-addressed pinned STE1 lexicon digest (kappa_lexicon), entry count, and SR-02 Noun/Verb disjointness proof status.',
    inputSchema: {
      type: 'object',
      properties: {
        includeEntries: { type: 'boolean', default: false },
      },
    },
  },
  {
    name: 'run_layer0_conformance',
    description:
      'Executes the 9 Stage-0a + Stage-0b golden vectors and PD-01..PD-12 anti-vacuity planted-defect drills.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_workspace',
    description:
      'Returns Prism Console compatible workspace metadata for uor://uor/layer0-notary including executable kappa, pinned lexicon digest, and supported components.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'validate_ste1_clause',
    description:
      'Validates plain text or an MCP tool description against UOR-STE1 rules (Stage-0a Unicode 17.0.0 Ranks 0-7 and Stage-0b STE1 Ranks 8-13), returning token POS classifications, clause word limits (20 procedural / 25 descriptive), noun-cluster counts, and passive-voice checks.',
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Draft tool description or technical prose to validate under UOR-STE1.',
        },
        profile: {
          type: 'string',
          enum: ['Ste1StrictV1', 'Ste1RgiAwareV1', 'UnicodeStrictV1'],
          default: 'Ste1StrictV1',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'get_ste1_lexicon_and_rules',
    description:
      'Returns the complete UOR-STE1 rule specification (Ranks 8-13), pinned closed lexicon entries, banned contract verbs, Prism integration artifact, and AI agent SKILL.md.',
    inputSchema: {
      type: 'object',
      properties: {
        includeSkillMarkdown: { type: 'boolean', default: true },
        includeLexiconEntries: { type: 'boolean', default: true },
      },
    },
  },
] as const;

export const PRISM_LAYER0_RESOURCES = [
  {
    uri: 'uor://uor/layer0-notary',
    name: 'Layer-0 Blind Notary Console Page',
    description: 'Prism Console page descriptor and subroute manifest.',
    mimeType: 'application/json',
  },
  {
    uri: 'uor://uor/layer0-notary/lexicon',
    name: 'Pinned Closed STE1 Lexicon',
    description: 'JCS-canonicalized uor.ste1.core+mcp.layer0 closed glossary bundle.',
    mimeType: 'application/json',
  },
  {
    uri: 'uor://uor/layer0-notary/claims',
    name: 'Layer-0 Formal Claims & Precedence',
    description: 'Stage-0a (0-7) and Stage-0b (8-13) refusal precedence and claim register.',
    mimeType: 'application/json',
  },
  {
    uri: 'uor://uor/ste1',
    name: 'UOR-STE1 Specification & Policy Artifact',
    description: 'Prism Console integration descriptor, STE1 rules catalog, and pinned lexicon summary.',
    mimeType: 'application/json',
  },
  {
    uri: 'uor://uor/ste1/skill',
    name: 'UOR-STE1 AI Agent SKILL.md',
    description: 'AI skill specification teaching agents how to author and validate UOR-STE1 text via MCP.',
    mimeType: 'text/markdown',
  },
] as const;

let cachedDefaultContext: PrismMcpContext | null = null;

export async function getDefaultMcpContext(): Promise<PrismMcpContext> {
  if (cachedDefaultContext) return cachedDefaultContext;
  const [lexicon, keypair] = await Promise.all([
    compilePinnedLexicon(CORE_STE1_LEXICON_SPEC),
    generateNotaryKeypair(),
  ]);
  cachedDefaultContext = {
    lexicon,
    keypair,
    treeSize: 1,
  };
  return cachedDefaultContext;
}

function asProfile(raw: unknown): AdmissionProfile {
  if (
    raw === 'Ste1StrictV1' ||
    raw === 'Ste1RgiAwareV1' ||
    raw === 'UnicodeStrictV1'
  ) {
    return raw;
  }
  return 'Ste1StrictV1';
}

export async function dispatchPrismMcpRequest(
  req: JsonRpcRequest,
  ctx: PrismMcpContext
): Promise<JsonRpcResponse> {
  const id = req.id ?? null;

  if (!req || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
    };
  }

  try {
    switch (req.method) {
      case 'initialize': {
        const requestedVersion =
          typeof req.params?.protocolVersion === 'string' &&
          (SUPPORTED_MCP_PROTOCOL_VERSIONS as readonly string[]).includes(
            req.params.protocolVersion
          )
            ? req.params.protocolVersion
            : SUPPORTED_MCP_PROTOCOL_VERSIONS[0];

        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: requestedVersion,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            serverInfo: {
              name: 'uor-layer0-blind-notary',
              title: 'UOR Layer-0 Admission & Blind Notary (Prism Console Page)',
              version: '1.0.0',
            },
            _meta: {
              'uor/namespace': 'uor/layer0-notary',
              'uor/uri': 'uor://uor/layer0-notary',
              'uor/hostCompatibility': 'https://prism.uor.foundation/',
            },
          },
        };
      }

      case 'notifications/initialized':
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };

      case 'tools/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            tools: PRISM_LAYER0_TOOLS,
          },
        };

      case 'resources/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            resources: PRISM_LAYER0_RESOURCES,
          },
        };

      case 'resources/read': {
        const uri = typeof req.params?.uri === 'string' ? req.params.uri : '';
        if (uri === 'uor://uor/layer0-notary') {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(
                    {
                      id: 'layer0-notary',
                      title: 'Layer-0 Blind Notary',
                      namespace: 'uor/layer0-notary',
                      host: 'https://prism.uor.foundation/',
                      transportStandard: 'mcp.streamable-http.v1',
                      protocolVersions: SUPPORTED_MCP_PROTOCOL_VERSIONS,
                      kappa_lexicon: ctx.lexicon.kappa_lexicon,
                      notaryKeyid: ctx.keypair.keyid,
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }
        if (uri === 'uor://uor/layer0-notary/lexicon') {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(
                    {
                      kappa_lexicon: ctx.lexicon.kappa_lexicon,
                      posDisjoint: ctx.lexicon.posDisjoint,
                      entryCount: ctx.lexicon.entries.length,
                      bannedContractVerbs: Array.from(ctx.lexicon.bannedContractVerbs),
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }
        if (uri === 'uor://uor/layer0-notary/claims') {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(
                    {
                      stage0aRanks: '0..7 (Unicode 17.0.0)',
                      stage0bRanks: '8..13 (ASD-STE100 / STE1)',
                      claims: ['UR-08', 'SR-01', 'SR-02', 'SR-03', 'SR-04', 'SR-05', 'SR-06', 'SR-07', 'SR-08'],
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }
        if (uri === 'uor://uor/ste1') {
          const mcpUrl = `${ctx.originUrl ?? 'http://localhost:3000'}/mcp`;
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify(
                    {
                      ...buildPrismSte1PolicyArtifact(ctx.lexicon, mcpUrl),
                      rules: STE1_RULE_CATALOG,
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }
        if (uri === 'uor://uor/ste1/skill') {
          const mcpUrl = `${ctx.originUrl ?? 'http://localhost:3000'}/mcp`;
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'text/markdown',
                  text: buildSte1SkillMarkdown(ctx.lexicon, mcpUrl),
                },
              ],
            },
          };
        }
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: `Resource not found: ${uri}` },
        };
      }

      case 'tools/call': {
        const name = typeof req.params?.name === 'string' ? req.params.name : '';
        const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

        if (name === 'get_workspace') {
          const structuredContent = {
            namespace: 'uor/layer0-notary',
            uri: 'uor://uor/layer0-notary',
            address: ctx.lexicon.kappa_lexicon,
            revision: ctx.lexicon.kappa_lexicon,
            components: [
              'stage0a-unicode17-gate',
              'stage0b-ste1-admission',
              'surface-envelope-jcs-v2',
              'dsse-ed25519-blind-notary',
            ],
            activation: {
              serving: {
                executable: ctx.keypair.keyid,
              },
            },
            hostTarget: 'https://prism.uor.foundation/',
            routes: [
              '#layer0-notary',
              '#uor-ste1',
              '#layer0-verifier',
              '#layer0-lexicon',
              '#layer0-conformance',
              '#layer0-integration',
            ],
          };
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
              structuredContent,
            },
          };
        }

        if (name === 'validate_ste1_clause') {
          const rawText = typeof args.text === 'string' ? args.text : '';
          if (!rawText.trim()) {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [{ type: 'text', text: 'Invalid arguments: non-empty "text" string is required.' }],
              },
            };
          }
          const profile = asProfile(args.profile);
          const analysis = analyzeSte1Text(rawText, profile, ctx.lexicon);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(analysis, null, 2) }],
              structuredContent: analysis,
            },
          };
        }

        if (name === 'get_ste1_lexicon_and_rules') {
          const includeSkill = args.includeSkillMarkdown !== false;
          const includeEntries = args.includeLexiconEntries !== false;
          const mcpUrl = `${ctx.originUrl ?? 'http://localhost:3000'}/mcp`;
          const structuredContent = {
            ...buildPrismSte1PolicyArtifact(ctx.lexicon, mcpUrl),
            rules: STE1_RULE_CATALOG,
            ...(includeEntries ? { entries: ctx.lexicon.entries } : {}),
            ...(includeSkill
              ? { skillMarkdown: buildSte1SkillMarkdown(ctx.lexicon, mcpUrl) }
              : {}),
          };
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
              structuredContent,
            },
          };
        }

        if (name === 'admit_layer0_manifest') {
          const rawManifest = args.manifest as RawMcpManifest | undefined;
          if (!rawManifest || !Array.isArray(rawManifest.tools)) {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [{ type: 'text', text: 'Invalid arguments: manifest.tools array is required.' }],
              },
            };
          }
          const profile = asProfile(args.profile);
          const nextTreeSize = ctx.treeSize + 1;
          const outcome = await runLayer0AdmissionAndNotarize(rawManifest, {
            profile,
            lexicon: ctx.lexicon,
            keypair: ctx.keypair,
            treeSize: nextTreeSize,
          });
          if (outcome.admitted) {
            ctx.treeSize = nextTreeSize;
          }
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(outcome, null, 2) }],
              structuredContent: outcome,
            },
          };
        }

        if (name === 'verify_layer0_receipt') {
          const bundle = args.bundle as NotarizedLayer0Bundle | undefined;
          if (!bundle || !bundle.envelope || !bundle.dsse) {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                isError: true,
                content: [{ type: 'text', text: 'Invalid arguments: NotarizedLayer0Bundle is required.' }],
              },
            };
          }
          const rawManifest = args.rawManifest as RawMcpManifest | undefined;
          const verification = await verifyNotarizedBundleOffline(
            bundle,
            ctx.lexicon,
            rawManifest
          );
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(verification, null, 2) }],
              structuredContent: verification,
            },
          };
        }

        if (name === 'inspect_pinned_lexicon') {
          const includeEntries = Boolean(args.includeEntries);
          const structuredContent = {
            kappa_lexicon: ctx.lexicon.kappa_lexicon,
            posDisjoint: ctx.lexicon.posDisjoint,
            nounVerbCollisions: ctx.lexicon.nounVerbCollisions,
            entryCount: ctx.lexicon.entries.length,
            bannedContractVerbs: Array.from(ctx.lexicon.bannedContractVerbs),
            ...(includeEntries ? { entries: ctx.lexicon.entries } : {}),
          };
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
              structuredContent,
            },
          };
        }

        if (name === 'run_layer0_conformance') {
          const [vectors, drills] = await Promise.all([
            runAllGoldenVectors(ctx.lexicon),
            runPlantedDefectDrills(),
          ]);
          const structuredContent = {
            vectorsTotal: vectors.length,
            vectorsPassed: vectors.filter((v) => v.passed).length,
            drillsTotal: drills.length,
            drillsCaught: drills.filter((d) => d.defectCaught).length,
            vectors: vectors.map((v) => ({
              id: v.vector.id,
              passed: v.passed,
              actualAdmitted: v.actualAdmitted,
              actualRank: v.actualRank,
              actualCode: v.actualCode,
            })),
            drills,
          };
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
              structuredContent,
            },
          };
        }

        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown MCP tool: ${name}` },
        };
      }

      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${req.method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : 'Internal Layer-0 MCP error',
      },
    };
  }
}
