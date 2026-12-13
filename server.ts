import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dispatchPrismMcpRequest,
  getDefaultMcpContext,
  type JsonRpcRequest,
  PRISM_LAYER0_RESOURCES,
  PRISM_LAYER0_TOOLS,
  SUPPORTED_MCP_PROTOCOL_VERSIONS,
} from './src/prism/mcpDispatcher.ts';
import {
  buildPrismSte1PolicyArtifact,
  buildSte1SkillMarkdown,
  STE1_RULE_CATALOG,
} from './src/prism/ste1SkillDoc.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRISM_HOST_URL = 'https://prism.uor.foundation/';
const PRISM_MCP_URL = 'https://prism.uor.foundation/mcp';
const PRISM_IPNS_GATEWAY_URL = 'https://ipfs.filebase.io/ipns/prism.uor.foundation/';

interface UpstreamProbeSummary {
  hostUrl: string;
  reachable: boolean;
  httpStatus: number | null;
  namespace: string | null;
  currentVersion: string | null;
  majorMinorAnchor: string | null;
  promotionKappa: string | null;
  uorAuthorityUri: string | null;
  uorAuthorityKappa: string | null;
  uorAuthorityPublicKeyRaw: string | null;
  stableMcpEndpoint: string | null;
  transportStandard: string | null;
  ipnsName: string | null;
  mcpProbeStatus: number | null;
  gatewayProbeStatus: number | null;
  fetchedAt: string;
  error: string | null;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPrismUpstreamSummary(): Promise<UpstreamProbeSummary> {
  const fetchedAt = new Date().toISOString();
  try {
    const [htmlRes, mcpRes, gwRes] = await Promise.allSettled([
      fetchWithTimeout(PRISM_HOST_URL),
      fetchWithTimeout(PRISM_MCP_URL, { method: 'GET' }),
      fetchWithTimeout(PRISM_IPNS_GATEWAY_URL, { method: 'HEAD' }),
    ]);

    const mcpProbeStatus = mcpRes.status === 'fulfilled' ? mcpRes.value.status : null;
    const gatewayProbeStatus = gwRes.status === 'fulfilled' ? gwRes.value.status : null;

    if (htmlRes.status !== 'fulfilled') {
      return {
        hostUrl: PRISM_HOST_URL,
        reachable: false,
        httpStatus: null,
        namespace: null,
        currentVersion: null,
        majorMinorAnchor: null,
        promotionKappa: null,
        uorAuthorityUri: null,
        uorAuthorityKappa: null,
        uorAuthorityPublicKeyRaw: null,
        stableMcpEndpoint: null,
        transportStandard: null,
        ipnsName: null,
        mcpProbeStatus,
        gatewayProbeStatus,
        fetchedAt,
        error: htmlRes.reason instanceof Error ? htmlRes.reason.message : 'Upstream fetch failed',
      };
    }

    const html = await htmlRes.value.text();
    const match = html.match(/<script id="uor-model" type="application\/json">([\s\S]*?)<\/script>/);
    if (!match) {
      return {
        hostUrl: PRISM_HOST_URL,
        reachable: htmlRes.value.ok,
        httpStatus: htmlRes.value.status,
        namespace: null,
        currentVersion: null,
        majorMinorAnchor: null,
        promotionKappa: null,
        uorAuthorityUri: null,
        uorAuthorityKappa: null,
        uorAuthorityPublicKeyRaw: null,
        stableMcpEndpoint: null,
        transportStandard: null,
        ipnsName: null,
        mcpProbeStatus,
        gatewayProbeStatus,
        fetchedAt,
        error: 'No #uor-model JSON block present in upstream HTML',
      };
    }

    const model = JSON.parse(match[1]) as {
      namespace?: string;
      releaseStream?: {
        currentVersion?: string;
        activeMajorMinorAnchor?: { version?: string; promotionKappa?: string };
      };
      uorAuthority?: {
        uri?: string;
        authorityKappa?: string;
        publicKeyRaw?: string;
      };
      stableMcpEndpoint?: {
        endpointTemplate?: string;
        transportStandard?: string;
        stableStream?: { ipnsName?: string };
      };
    };

    return {
      hostUrl: PRISM_HOST_URL,
      reachable: htmlRes.value.ok,
      httpStatus: htmlRes.value.status,
      namespace: model.namespace ?? null,
      currentVersion: model.releaseStream?.currentVersion ?? null,
      majorMinorAnchor: model.releaseStream?.activeMajorMinorAnchor?.version ?? null,
      promotionKappa: model.releaseStream?.activeMajorMinorAnchor?.promotionKappa ?? null,
      uorAuthorityUri: model.uorAuthority?.uri ?? null,
      uorAuthorityKappa: model.uorAuthority?.authorityKappa ?? null,
      uorAuthorityPublicKeyRaw: model.uorAuthority?.publicKeyRaw ?? null,
      stableMcpEndpoint: model.stableMcpEndpoint?.endpointTemplate ?? null,
      transportStandard: model.stableMcpEndpoint?.transportStandard ?? null,
      ipnsName: model.stableMcpEndpoint?.stableStream?.ipnsName ?? null,
      mcpProbeStatus,
      gatewayProbeStatus,
      fetchedAt,
      error: null,
    };
  } catch (err) {
    return {
      hostUrl: PRISM_HOST_URL,
      reachable: false,
      httpStatus: null,
      namespace: null,
      currentVersion: null,
      majorMinorAnchor: null,
      promotionKappa: null,
      uorAuthorityUri: null,
      uorAuthorityKappa: null,
      uorAuthorityPublicKeyRaw: null,
      stableMcpEndpoint: null,
      transportStandard: null,
      ipnsName: null,
      mcpProbeStatus: null,
      gatewayProbeStatus: null,
      fetchedAt,
      error: err instanceof Error ? err.message : 'Upstream probe error',
    };
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Permissive CORS for Prism Console cross-origin MCP & discovery interoperability
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Machine-readable Prism Console Page & MCP Discovery Descriptor
  app.get('/.well-known/uor-prism-page.json', async (req, res) => {
    const ctx = await getDefaultMcpContext();
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    res.json({
      type: 'uor.prism.page-manifest.v1',
      id: 'layer0-notary',
      title: 'Layer-0 Blind Notary',
      namespace: 'uor/layer0-notary',
      uri: 'uor://uor/layer0-notary',
      hostTarget: PRISM_HOST_URL,
      transportStandard: 'mcp.streamable-http.v1',
      protocolVersions: SUPPORTED_MCP_PROTOCOL_VERSIONS,
      mcpEndpoint: `${baseUrl}/mcp`,
      brandThemeCompatible: true,
      kappa_lexicon: ctx.lexicon.kappa_lexicon,
      notaryKeyid: ctx.keypair.keyid,
      routes: [
        { hash: '#layer0-notary', uorUri: 'uor://uor/layer0-notary', view: 'Admission Pipeline' },
        { hash: '#uor-ste1', uorUri: 'uor://uor/ste1', view: 'UOR-STE1 Specification & Skill' },
        { hash: '#layer0-verifier', uorUri: 'uor://uor/layer0-notary/verifier', view: 'Offline Verifier' },
        { hash: '#layer0-lexicon', uorUri: 'uor://uor/layer0-notary/lexicon', view: 'Pinned Lexicon' },
        { hash: '#layer0-conformance', uorUri: 'uor://uor/layer0-notary/conformance', view: 'Conformance & Drills' },
        { hash: '#layer0-integration', uorUri: 'uor://uor/layer0-notary/integration', view: 'Prism Page Manifest' },
      ],
      tools: PRISM_LAYER0_TOOLS.map((t) => t.name),
      resources: PRISM_LAYER0_RESOURCES.map((r) => r.uri),
    });
  });

  app.get('/.well-known/oauth-protected-resource', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    res.json({
      resource: `${baseUrl}/mcp`,
      authorization_servers: ['https://prism.uor.foundation/.well-known/oauth-authorization-server'],
      bearer_methods_supported: ['header'],
      scopes_supported: ['uor:layer0:admit', 'uor:layer0:verify', 'uor:layer0:read'],
    });
  });

  // Streamable HTTP MCP Endpoint (mcp.streamable-http.v1)
  app.get('/mcp', async (_req, res) => {
    const ctx = await getDefaultMcpContext();
    res.json({
      type: 'uor.mcp.endpoint.v1',
      transportStandard: 'mcp.streamable-http.v1',
      protocolVersions: SUPPORTED_MCP_PROTOCOL_VERSIONS,
      namespace: 'uor/layer0-notary',
      uri: 'uor://uor/layer0-notary',
      kappa_lexicon: ctx.lexicon.kappa_lexicon,
      tools: PRISM_LAYER0_TOOLS.map((t) => t.name),
      resources: PRISM_LAYER0_RESOURCES.map((r) => r.uri),
    });
  });

  app.post('/mcp', async (req, res) => {
    const ctx = await getDefaultMcpContext();
    ctx.originUrl = `${req.protocol}://${req.get('host')}`;
    const body = req.body as JsonRpcRequest | JsonRpcRequest[];

    if (Array.isArray(body)) {
      const results = await Promise.all(
        body.map((item) => dispatchPrismMcpRequest(item, ctx))
      );
      res.setHeader('Mcp-Protocol-Version', SUPPORTED_MCP_PROTOCOL_VERSIONS[0]);
      res.json(results);
      return;
    }

    if (body?.method === 'notifications/initialized') {
      res.status(202).end();
      return;
    }

    const response = await dispatchPrismMcpRequest(body, ctx);
    res.setHeader('Mcp-Protocol-Version', SUPPORTED_MCP_PROTOCOL_VERSIONS[0]);
    res.json(response);
  });

  // Live UOR-STE1 AI Skill & Lexicon HTTP Endpoints
  app.get('/api/ste1/skill.md', async (req, res) => {
    const ctx = await getDefaultMcpContext();
    const mcpUrl = `${req.protocol}://${req.get('host')}/mcp`;
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(buildSte1SkillMarkdown(ctx.lexicon, mcpUrl));
  });

  app.get('/api/ste1/lexicon.json', async (req, res) => {
    const ctx = await getDefaultMcpContext();
    const mcpUrl = `${req.protocol}://${req.get('host')}/mcp`;
    res.json({
      ...buildPrismSte1PolicyArtifact(ctx.lexicon, mcpUrl),
      rules: STE1_RULE_CATALOG,
      entries: ctx.lexicon.entries,
    });
  });

  // Live upstream sync endpoint querying https://prism.uor.foundation/
  app.get('/api/prism/upstream', async (_req, res) => {
    const summary = await fetchPrismUpstreamSummary();
    res.json(summary);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res, next) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        next();
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Layer-0 Blind Notary Prism Console server listening on http://0.0.0.0:${port}`);
  });
}

void createServer();
