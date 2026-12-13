import type { EphemeralNotaryKeypair } from '../kernel/crypto.ts';
import type { PinnedLexiconBundle } from '../kernel/types.ts';
import type { Layer0Route, PrismThemeMode } from '../components/PrismConsoleShell.tsx';
import {
  dispatchPrismMcpRequest,
  type JsonRpcRequest,
  type JsonRpcResponse,
} from './mcpDispatcher.ts';

export const PRISM_BROADCAST_CHANNEL = 'uor-prism-console';

export interface PrismUpstreamSummary {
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

export interface BridgeEventLogEntry {
  id: string;
  direction: 'inbound' | 'outbound';
  channel: 'postMessage' | 'BroadcastChannel' | 'mcp-http';
  type: string;
  summary: string;
  timestamp: string;
}

export interface PrismHostBridgeCallbacks {
  getKernelContext: () => {
    lexicon: PinnedLexiconBundle | null;
    keypair: EphemeralNotaryKeypair | null;
  };
  onThemeSync: (theme: PrismThemeMode) => void;
  onScopeSync: (scope: string) => void;
  onNavigateSync: (route: Layer0Route) => void;
  onResolveUriSync: (uri: string) => void;
  onLogEvent: (entry: BridgeEventLogEntry) => void;
}

function makeLogEntry(
  direction: BridgeEventLogEntry['direction'],
  channel: BridgeEventLogEntry['channel'],
  type: string,
  summary: string
): BridgeEventLogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    direction,
    channel,
    type,
    summary,
    timestamp: new Date().toISOString(),
  };
}

function isValidTheme(val: unknown): val is PrismThemeMode {
  return (
    val === 'auto' ||
    val === 'light' ||
    val === 'dark' ||
    val === 'high-contrast'
  );
}

function isValidRoute(val: unknown): val is Layer0Route {
  return (
    val === 'workbench' ||
    val === 'ste1' ||
    val === 'verifier' ||
    val === 'lexicon' ||
    val === 'conformance' ||
    val === 'integration'
  );
}

export function createPrismHostBridge(callbacks: PrismHostBridgeCallbacks) {
  let treeSize = 1;
  let bc: BroadcastChannel | null = null;

  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel(PRISM_BROADCAST_CHANNEL);
  }

  const handleControlMessage = (
    data: Record<string, unknown>,
    channel: 'postMessage' | 'BroadcastChannel'
  ): boolean => {
    const msgType = typeof data.type === 'string' ? data.type : '';
    if (msgType === 'uor.prism.theme' && isValidTheme(data.theme)) {
      callbacks.onThemeSync(data.theme);
      callbacks.onLogEvent(makeLogEntry('inbound', channel, msgType, `Synced theme -> ${data.theme}`));
      return true;
    }
    if (msgType === 'uor.prism.scope' && typeof data.scope === 'string' && data.scope.trim()) {
      callbacks.onScopeSync(data.scope.trim());
      callbacks.onLogEvent(makeLogEntry('inbound', channel, msgType, `Synced scope -> ${data.scope.trim()}`));
      return true;
    }
    if (msgType === 'uor.prism.navigate' && isValidRoute(data.route)) {
      callbacks.onNavigateSync(data.route);
      callbacks.onLogEvent(makeLogEntry('inbound', channel, msgType, `Navigated -> ${data.route}`));
      return true;
    }
    if (msgType === 'uor.prism.resolve' && typeof data.uri === 'string' && data.uri.trim()) {
      callbacks.onResolveUriSync(data.uri.trim());
      callbacks.onLogEvent(makeLogEntry('inbound', channel, msgType, `Resolved ${data.uri.trim()}`));
      return true;
    }
    return false;
  };

  const handleMcpRpc = async (req: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const { lexicon, keypair } = callbacks.getKernelContext();
    if (!lexicon || !keypair) {
      return {
        jsonrpc: '2.0',
        id: req?.id ?? null,
        error: { code: -32000, message: 'Layer-0 kernel is still initializing' },
      };
    }
    const ctx = { lexicon, keypair, treeSize };
    const response = await dispatchPrismMcpRequest(req, ctx);
    treeSize = ctx.treeSize;
    return response;
  };

  const onWindowMessage = (event: MessageEvent) => {
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return;

    // 1. Prism Console exact uor.browser.mcp protocol (manager-app.js pattern)
    if (data.type === 'uor.browser.mcp' && data.q && typeof data.q === 'object') {
      const rpcReq = data.q as JsonRpcRequest;
      const port = event.ports?.[0];
      callbacks.onLogEvent(
        makeLogEntry('inbound', 'postMessage', 'uor.browser.mcp', `MCP ${rpcReq.method}`)
      );
      void handleMcpRpc(rpcReq).then((reply) => {
        if (port) {
          port.postMessage(reply);
          try {
            port.close();
          } catch {
            // ignore closed port
          }
        } else if (event.source && 'postMessage' in event.source) {
          (event.source as Window).postMessage(
            { type: 'uor.browser.mcp.response', response: reply },
            '*'
          );
        }
        callbacks.onLogEvent(
          makeLogEntry('outbound', 'postMessage', 'uor.browser.mcp.response', `Replied ${rpcReq.method}`)
        );
      });
      return;
    }

    // 2. Direct JSON-RPC 2.0 MCP message over postMessage
    if (data.jsonrpc === '2.0' && typeof data.method === 'string') {
      const rpcReq = data as unknown as JsonRpcRequest;
      const port = event.ports?.[0];
      callbacks.onLogEvent(
        makeLogEntry('inbound', 'postMessage', 'jsonrpc-2.0', `MCP ${rpcReq.method}`)
      );
      void handleMcpRpc(rpcReq).then((reply) => {
        if (port) {
          port.postMessage(reply);
          try {
            port.close();
          } catch {
            // ignore
          }
        } else if (event.source && 'postMessage' in event.source) {
          (event.source as Window).postMessage(reply, '*');
        }
      });
      return;
    }

    // 3. Prism Console UI host synchronization
    handleControlMessage(data, 'postMessage');
  };

  const onBroadcastMessage = (event: MessageEvent) => {
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return;
    handleControlMessage(data, 'BroadcastChannel');
  };

  window.addEventListener('message', onWindowMessage);
  bc?.addEventListener('message', onBroadcastMessage);

  const emitToHost = (type: string, payload: Record<string, unknown>) => {
    const envelope = {
      type,
      namespace: 'uor/layer0-notary',
      uri: 'uor://uor/layer0-notary',
      timestamp: new Date().toISOString(),
      ...payload,
    };

    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(envelope, '*');
        callbacks.onLogEvent(
          makeLogEntry('outbound', 'postMessage', type, 'Posted event to window.parent')
        );
      } catch {
        // ignore cross-origin restrictions if any
      }
    }

    if (bc) {
      try {
        bc.postMessage(envelope);
        callbacks.onLogEvent(
          makeLogEntry('outbound', 'BroadcastChannel', type, 'Broadcast on uor-prism-console')
        );
      } catch {
        // ignore closed channel
      }
    }
  };

  const runSelfTestBridge = async (): Promise<JsonRpcResponse> => {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = (ev) => {
        resolve(ev.data as JsonRpcResponse);
        try {
          channel.port1.close();
        } catch {
          // ignore
        }
      };
      window.postMessage(
        {
          type: 'uor.browser.mcp',
          q: {
            jsonrpc: '2.0',
            id: Date.now(),
            method: 'tools/call',
            params: { name: 'get_workspace', arguments: {} },
          },
        },
        '*',
        [channel.port2]
      );
    });
  };

  return {
    emitToHost,
    runSelfTestBridge,
    destroy: () => {
      window.removeEventListener('message', onWindowMessage);
      bc?.removeEventListener('message', onBroadcastMessage);
      bc?.close();
    },
  };
}

export async function fetchPrismUpstreamLive(): Promise<PrismUpstreamSummary> {
  // Prefer local backend /api/prism/upstream (aggregates HTML #uor-model + /mcp + DNSLink probes)
  try {
    const res = await fetch('/api/prism/upstream');
    if (res.ok) {
      return (await res.json()) as PrismUpstreamSummary;
    }
  } catch {
    // Fall back to direct browser CORS fetch from https://prism.uor.foundation/
  }

  const fetchedAt = new Date().toISOString();
  try {
    const htmlRes = await fetch('https://prism.uor.foundation/');
    const html = await htmlRes.text();
    const match = html.match(/<script id="uor-model" type="application\/json">([\s\S]*?)<\/script>/);
    const model = match
      ? (JSON.parse(match[1]) as {
          namespace?: string;
          releaseStream?: {
            currentVersion?: string;
            activeMajorMinorAnchor?: { version?: string; promotionKappa?: string };
          };
          uorAuthority?: { uri?: string; authorityKappa?: string; publicKeyRaw?: string };
          stableMcpEndpoint?: {
            endpointTemplate?: string;
            transportStandard?: string;
            stableStream?: { ipnsName?: string };
          };
        })
      : {};

    return {
      hostUrl: 'https://prism.uor.foundation/',
      reachable: htmlRes.ok,
      httpStatus: htmlRes.status,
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
      mcpProbeStatus: null,
      gatewayProbeStatus: null,
      fetchedAt,
      error: null,
    };
  } catch (err) {
    return {
      hostUrl: 'https://prism.uor.foundation/',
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
      error: err instanceof Error ? err.message : 'Unable to reach https://prism.uor.foundation/',
    };
  }
}

export async function callLocalMcpEndpoint(
  req: JsonRpcRequest
): Promise<JsonRpcResponse> {
  const res = await fetch('/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Mcp-Protocol-Version': '2025-11-25',
    },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from /mcp`);
  }
  return (await res.json()) as JsonRpcResponse;
}
