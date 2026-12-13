import { useState } from 'react';
import { CheckCircle2, Play, Radio, RefreshCw, ShieldAlert } from 'lucide-react';
import type { PinnedLexiconBundle } from '../kernel/types';
import { GOLDEN_VECTORS } from '../kernel/vectorsAndDrills';
import type { JsonRpcResponse } from '../prism/mcpDispatcher';
import {
  type BridgeEventLogEntry,
  callLocalMcpEndpoint,
  type PrismUpstreamSummary,
} from '../prism/prismBridge';

interface PrismIntegrationViewProps {
  lexicon: PinnedLexiconBundle;
  prismIdUri: string;
  scope: string;
  upstream: PrismUpstreamSummary | null;
  isSyncingUpstream: boolean;
  onSyncUpstream: () => void;
  bridgeEvents: readonly BridgeEventLogEntry[];
  onTestBridge: () => Promise<JsonRpcResponse>;
}

export function PrismIntegrationView({
  lexicon,
  prismIdUri,
  scope,
  upstream,
  isSyncingUpstream,
  onSyncUpstream,
  bridgeEvents,
  onTestBridge,
}: PrismIntegrationViewProps) {
  const [probeOutput, setProbeOutput] = useState<string | null>(null);
  const [probeTitle, setProbeTitle] = useState<string | null>(null);
  const [probeBusy, setProbeBusy] = useState<boolean>(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const harnessSnippet = {
    mcpServers: {
      'uor-layer0-blind-notary': {
        type: 'http',
        transport: 'mcp.streamable-http.v1',
        url: `${origin}/mcp`,
        discoveryUrl: `${origin}/.well-known/uor-prism-page.json`,
      },
    },
    prismPage: {
      id: 'layer0-notary',
      title: 'Layer-0 Blind Notary',
      uri: 'uor://uor/layer0-notary',
      hostTarget: 'https://prism.uor.foundation/',
      hashRoutes: [
        '#layer0-notary',
        '#layer0-verifier',
        '#layer0-lexicon',
        '#layer0-conformance',
        '#layer0-integration',
      ],
    },
  };

  const handleTestMcpList = async () => {
    setProbeBusy(true);
    setProbeTitle('POST /mcp -> tools/list');
    try {
      const res = await callLocalMcpEndpoint({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/list',
      });
      setProbeOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setProbeOutput(err instanceof Error ? err.message : 'Failed to call /mcp');
    } finally {
      setProbeBusy(false);
    }
  };

  const handleTestMcpAdmit = async () => {
    setProbeBusy(true);
    setProbeTitle('POST /mcp -> tools/call (admit_layer0_manifest)');
    try {
      const res = await callLocalMcpEndpoint({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: 'admit_layer0_manifest',
          arguments: {
            manifest: GOLDEN_VECTORS[0].manifest,
            profile: 'Ste1StrictV1',
          },
        },
      });
      setProbeOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setProbeOutput(err instanceof Error ? err.message : 'Failed to call /mcp');
    } finally {
      setProbeBusy(false);
    }
  };

  const handleTestHostBridge = async () => {
    setProbeBusy(true);
    setProbeTitle('window.postMessage -> uor.browser.mcp (MessageChannel)');
    try {
      const res = await onTestBridge();
      setProbeOutput(JSON.stringify(res, null, 2));
    } catch (err) {
      setProbeOutput(err instanceof Error ? err.message : 'Bridge probe failed');
    } finally {
      setProbeBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Prism Console Integration &amp; Live Protocol Bridge
          </h1>
          <p className="max-w-2xl text-sm text-[var(--quiet)]">
            Live interoperability with <code className="font-mono text-xs">https://prism.uor.foundation/</code> via
            Streamable HTTP MCP (<code className="font-mono text-xs">/mcp</code>),{' '}
            <code className="font-mono text-xs">uor.browser.mcp</code> MessageChannel RPC, and live{' '}
            <code className="font-mono text-xs">#uor-model</code> anchor sync.
          </p>
        </div>

        <button
          type="button"
          onClick={onSyncUpstream}
          disabled={isSyncingUpstream}
          className="prism-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncingUpstream ? 'animate-spin' : ''}`} />
          <span>{isSyncingUpstream ? 'Syncing Prism Host...' : 'Sync Live Prism Console'}</span>
        </button>
      </div>

      {/* Upstream Host Sync Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">
            Upstream Host (prism.uor.foundation)
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
            {upstream?.reachable ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>
                  Online · v{upstream.currentVersion ?? '—'} (anchor{' '}
                  {upstream.majorMinorAnchor ?? '—'})
                </span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--status-warn-ink)]" />
                <span>{upstream ? upstream.error ?? 'Unavailable' : 'Waiting for sync...'}</span>
              </>
            )}
          </p>
          {upstream?.uorAuthorityUri && (
            <p className="mt-1 font-mono text-xs text-[var(--quiet)] break-all">
              Authority: {upstream.uorAuthorityUri} ·{' '}
              {upstream.uorAuthorityKappa?.slice(0, 22)}...
            </p>
          )}
        </div>

        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">
            Local MCP &amp; Discovery Endpoints
          </p>
          <p className="mt-1.5 font-mono text-xs font-bold text-[var(--ink)] break-all">
            POST {origin}/mcp
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--quiet)] break-all">
            GET /.well-known/uor-prism-page.json · mcp.streamable-http.v1
          </p>
        </div>

        <div className="prism-card p-4">
          <p className="text-xs font-semibold text-[var(--quiet)]">
            Active Context &amp; Upstream Probes
          </p>
          <p className="mt-1.5 font-mono text-xs font-bold text-[var(--ink)] break-all">
            {scope} · {prismIdUri}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--quiet)]">
            Upstream /mcp: {upstream?.mcpProbeStatus ?? '—'} · IPNS gateway:{' '}
            {upstream?.gatewayProbeStatus ?? '—'}
          </p>
        </div>
      </div>

      {/* Live Protocol Self-Test Bar */}
      <section className="prism-card p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Interactive MCP &amp; Prism Host Bridge Verification
            </h2>
            <p className="text-xs text-[var(--quiet)]">
              Execute real JSON-RPC 2.0 calls against this applet&apos;s Streamable HTTP{' '}
              <code className="font-mono">/mcp</code> server or{' '}
              <code className="font-mono">uor.browser.mcp</code> MessageChannel listener.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleTestMcpList()}
              disabled={probeBusy}
              className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Test POST /mcp (tools/list)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTestMcpAdmit()}
              disabled={probeBusy}
              className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Admit via /mcp</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTestHostBridge()}
              disabled={probeBusy}
              className="prism-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Ping uor.browser.mcp Bridge</span>
            </button>
          </div>
        </div>

        {probeOutput && (
          <div className="space-y-1.5">
            <p className="font-mono text-xs font-semibold text-[var(--accent)]">{probeTitle}</p>
            <pre
              data-testid="mcp-probe-output"
              className="max-h-72 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs text-[var(--ink)]"
            >
              {probeOutput}
            </pre>
          </div>
        )}
      </section>

      {/* Host Bridge Message Log */}
      <section className="prism-card overflow-hidden">
        <div className="border-b border-[var(--line)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Host Bridge Traffic (postMessage · MessageChannel · BroadcastChannel)
          </h2>
          <p className="text-xs text-[var(--quiet)]">
            Compatible with <code className="font-mono">prism.uor.foundation</code>{' '}
            <code className="font-mono">uor.browser.mcp</code> RPC, theme/scope sync, and redacted notarization events.
          </p>
        </div>

        {bridgeEvents.length === 0 ? (
          <div className="p-5 text-xs text-[var(--quiet)]">
            No bridge messages logged yet. Click &ldquo;Ping uor.browser.mcp Bridge&rdquo; or run an
            admission in the workbench to emit a BroadcastChannel event.
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)] max-h-56 overflow-auto">
            {bridgeEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-1 px-5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded px-1.5 py-0.5 font-mono text-xs font-semibold bg-[var(--surface-muted)] text-[var(--ink)]">
                    {ev.direction} · {ev.channel}
                  </span>
                  <span className="font-mono font-semibold text-[var(--accent)]">{ev.type}</span>
                </div>
                <span className="font-mono text-[var(--quiet)] truncate">{ev.summary}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Registration & Harness Descriptor */}
      <section className="prism-card p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          Prism Console &amp; MCP Client Registration Descriptor
        </h2>
        <p className="text-xs text-[var(--quiet)]">
          Matches <code className="font-mono">prism.uor.foundation</code>{' '}
          <code className="font-mono">harnessConfigs</code> and binds to pinned lexicon{' '}
          <code className="font-mono">{lexicon.kappa_lexicon}</code>.
        </p>
        <pre className="max-h-72 overflow-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3.5 font-mono text-xs text-[var(--ink)]">
          {JSON.stringify(harnessSnippet, null, 2)}
        </pre>
      </section>
    </div>
  );
}
