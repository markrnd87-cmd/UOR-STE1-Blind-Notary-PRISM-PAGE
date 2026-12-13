import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Layer0Route,
  PrismConsoleShell,
  type PrismThemeMode,
} from './components/PrismConsoleShell';
import {
  type EphemeralNotaryKeypair,
  generateNotaryKeypair,
} from './kernel/crypto';
import { compilePinnedLexicon, CORE_STE1_LEXICON_SPEC } from './kernel/lexicon';
import type {
  AdmissionPipelineResult,
  LexemeEntry,
  PinnedLexiconBundle,
  PinnedLexiconSpec,
} from './kernel/types';
import { Layer0NotaryPage } from './pages/Layer0NotaryPage';
import type { JsonRpcResponse } from './prism/mcpDispatcher';
import {
  type BridgeEventLogEntry,
  createPrismHostBridge,
  fetchPrismUpstreamLive,
  type PrismUpstreamSummary,
} from './prism/prismBridge';

const PRISM_THEME_KEY = 'uor-console-theme';
const FALLBACK_THEME_KEY = 'uor-prism-theme';
const PRISM_ORG_KEY = 'uor-console-org';

const ROUTE_TO_HASH: Record<Layer0Route, string> = {
  workbench: '#layer0-notary',
  ste1: '#uor-ste1',
  verifier: '#layer0-verifier',
  lexicon: '#layer0-lexicon',
  conformance: '#layer0-conformance',
  integration: '#layer0-integration',
};

function parseRouteFromHash(hash: string): Layer0Route {
  const normalized = hash.trim().toLowerCase();
  switch (normalized) {
    case '#uor-ste1':
    case '#ste1':
      return 'ste1';
    case '#layer0-verifier':
    case '#verifier':
      return 'verifier';
    case '#layer0-lexicon':
    case '#lexicon':
      return 'lexicon';
    case '#layer0-conformance':
    case '#conformance':
      return 'conformance';
    case '#layer0-integration':
    case '#integration':
      return 'integration';
    case '#layer0-notary':
    case '#workbench':
    case '':
    default:
      return 'workbench';
  }
}

function loadInitialTheme(): PrismThemeMode {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramTheme = params.get('theme');
    if (
      paramTheme === 'auto' ||
      paramTheme === 'light' ||
      paramTheme === 'dark' ||
      paramTheme === 'high-contrast'
    ) {
      return paramTheme;
    }
    const saved =
      window.localStorage.getItem(PRISM_THEME_KEY) ||
      window.localStorage.getItem(FALLBACK_THEME_KEY);
    if (
      saved === 'auto' ||
      saved === 'light' ||
      saved === 'dark' ||
      saved === 'high-contrast'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage read failures in restricted frames
  }
  return 'auto';
}

function loadInitialScope(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramScope = params.get('scope');
    if (paramScope) return paramScope;
    const saved = window.localStorage.getItem(PRISM_ORG_KEY);
    if (
      saved === 'uor://uor/layer0-notary' ||
      saved === 'uor://uor' ||
      saved === 'uor://uor/ste1'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'uor://uor/layer0-notary';
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState<Layer0Route>(() =>
    parseRouteFromHash(window.location.hash)
  );
  const [theme, setTheme] = useState<PrismThemeMode>(loadInitialTheme);
  const [scope, setScope] = useState<string>(loadInitialScope);
  const [uriStatus, setUriStatus] = useState<string | null>(null);

  const [lexiconSpec, setLexiconSpec] = useState<PinnedLexiconSpec>(CORE_STE1_LEXICON_SPEC);
  const [lexicon, setLexicon] = useState<PinnedLexiconBundle | null>(null);
  const [notaryKeypair, setNotaryKeypair] = useState<EphemeralNotaryKeypair | null>(null);

  const [upstream, setUpstream] = useState<PrismUpstreamSummary | null>(null);
  const [isSyncingUpstream, setIsSyncingUpstream] = useState<boolean>(false);
  const [bridgeEvents, setBridgeEvents] = useState<BridgeEventLogEntry[]>([]);

  const kernelRef = useRef<{
    lexicon: PinnedLexiconBundle | null;
    keypair: EphemeralNotaryKeypair | null;
  }>({ lexicon: null, keypair: null });

  kernelRef.current = { lexicon, keypair: notaryKeypair };

  const bridgeRef = useRef<ReturnType<typeof createPrismHostBridge> | null>(null);

  // Apply Prism Console theme attribute and persist matching Prism Console storage keys
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(PRISM_THEME_KEY, theme);
      window.localStorage.setItem(FALLBACK_THEME_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRISM_ORG_KEY, scope);
    } catch {
      // Ignore storage write failures
    }
  }, [scope]);

  // Synchronize route on browser hash changes
  useEffect(() => {
    const onHashChange = () => {
      setActiveRoute(parseRouteFromHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Compile pinned lexicon and initialize Layer-0 Ed25519 notary keypair
  useEffect(() => {
    let cancelled = false;
    async function initKernel() {
      const [compiledLex, kp] = await Promise.all([
        compilePinnedLexicon(lexiconSpec),
        notaryKeypair ? Promise.resolve(notaryKeypair) : generateNotaryKeypair(),
      ]);
      if (cancelled) return;
      setLexicon(compiledLex);
      if (!notaryKeypair) setNotaryKeypair(kp);
    }
    void initKernel();
    return () => {
      cancelled = true;
    };
  }, [lexiconSpec, notaryKeypair]);

  const navigate = useCallback((route: Layer0Route) => {
    setActiveRoute(route);
    setUriStatus(null);
    const nextHash = ROUTE_TO_HASH[route];
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0 });
  }, []);

  const handleResolveUorUri = useCallback(
    (rawUri: string) => {
      const trimmed = rawUri.trim();
      const lower = trimmed.toLowerCase();

      if (!trimmed) {
        setUriStatus('Enter a uor:// resource URI to resolve.');
        return;
      }

      if (lower === 'uor://uor/layer0-notary' || lower === 'uor://uor') {
        setScope(lower);
        setActiveRoute('workbench');
        window.history.replaceState(null, '', ROUTE_TO_HASH.workbench);
        setUriStatus(`Resolved ${trimmed} -> Admission Pipeline (#layer0-notary)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower === 'uor://uor/layer0-notary/verifier') {
        setActiveRoute('verifier');
        window.history.replaceState(null, '', ROUTE_TO_HASH.verifier);
        setUriStatus(`Resolved ${trimmed} -> Offline Verifier (#layer0-verifier)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower === 'uor://uor/ste1' || lower === 'uor://uor/ste1/skill') {
        setScope('uor://uor/ste1');
        setActiveRoute('ste1');
        window.history.replaceState(null, '', ROUTE_TO_HASH.ste1);
        setUriStatus(`Resolved ${trimmed} -> UOR-STE1 Spec & Skill (#uor-ste1)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower === 'uor://uor/layer0-notary/lexicon') {
        setActiveRoute('lexicon');
        window.history.replaceState(null, '', ROUTE_TO_HASH.lexicon);
        setUriStatus(`Resolved ${trimmed} -> Pinned Lexicon (#layer0-lexicon)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower === 'uor://uor/layer0-notary/conformance') {
        setActiveRoute('conformance');
        window.history.replaceState(null, '', ROUTE_TO_HASH.conformance);
        setUriStatus(`Resolved ${trimmed} -> Conformance & Drills (#layer0-conformance)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower === 'uor://uor/layer0-notary/integration') {
        setActiveRoute('integration');
        window.history.replaceState(null, '', ROUTE_TO_HASH.integration);
        setUriStatus(`Resolved ${trimmed} -> Prism Page Manifest (#layer0-integration)`);
        window.scrollTo({ top: 0 });
        return;
      }

      if (lower.startsWith('uor://id/') || lower.startsWith('sha256:')) {
        setActiveRoute('verifier');
        window.history.replaceState(null, '', ROUTE_TO_HASH.verifier);
        setUriStatus(
          `Resolved ${trimmed} -> Offline Verifier (#layer0-verifier) for content-addressed inspection`
        );
        window.scrollTo({ top: 0 });
        return;
      }

      setUriStatus(
        `Unrecognized local URI "${trimmed}". Try uor://uor/layer0-notary[/verifier|/lexicon|/conformance|/integration] or uor://uor/ste1.`
      );
    },
    []
  );

  // Support boot query parameter ?uor=... for Prism Console URI handoff
  useEffect(() => {
    try {
      const uorParam = new URLSearchParams(window.location.search).get('uor');
      if (uorParam) {
        handleResolveUorUri(uorParam);
      }
    } catch {
      // Ignore query parse failures
    }
  }, [handleResolveUorUri]);

  // Bind Prism Console postMessage + BroadcastChannel host bridge
  useEffect(() => {
    const bridge = createPrismHostBridge({
      getKernelContext: () => kernelRef.current,
      onThemeSync: (nextTheme) => setTheme(nextTheme),
      onScopeSync: (nextScope) => setScope(nextScope),
      onNavigateSync: (nextRoute) => navigate(nextRoute),
      onResolveUriSync: (nextUri) => handleResolveUorUri(nextUri),
      onLogEvent: (entry) =>
        setBridgeEvents((prev) => [entry, ...prev].slice(0, 20)),
    });
    bridgeRef.current = bridge;
    return () => {
      bridge.destroy();
      bridgeRef.current = null;
    };
  }, [handleResolveUorUri, navigate]);

  // Announce readiness to parent Prism Console once kernel initializes
  useEffect(() => {
    if (lexicon && notaryKeypair) {
      bridgeRef.current?.emitToHost('uor.prism.page.ready', {
        id: 'layer0-notary',
        kappa_lexicon: lexicon.kappa_lexicon,
        notaryKeyid: notaryKeypair.keyid,
        transportStandard: 'mcp.streamable-http.v1',
      });
    }
  }, [lexicon, notaryKeypair]);

  const handleSyncUpstream = useCallback(async () => {
    setIsSyncingUpstream(true);
    try {
      const summary = await fetchPrismUpstreamLive();
      setUpstream(summary);
    } finally {
      setIsSyncingUpstream(false);
    }
  }, []);

  useEffect(() => {
    void handleSyncUpstream();
  }, [handleSyncUpstream]);

  const handleAdmissionOutcome = useCallback((outcome: AdmissionPipelineResult) => {
    if (outcome.admitted && outcome.bundle) {
      bridgeRef.current?.emitToHost('uor.layer0.receipt', {
        kappa_lexicon: outcome.bundle.chain.kappa_lexicon,
        kappa_manifest: outcome.bundle.chain.kappa_manifest,
        kappa_receipt: outcome.bundle.chain.kappa_receipt,
        diagnostic: 'Redacted::Withheld',
      });
    } else if (outcome.refusal) {
      bridgeRef.current?.emitToHost('uor.layer0.refusal', {
        stage: outcome.refusal.stage,
        rank: outcome.refusal.rank,
        code: outcome.refusal.code,
        diagnostic: 'Redacted::Withheld',
      });
    }
  }, []);

  const handleTestBridge = useCallback(async (): Promise<JsonRpcResponse> => {
    if (!bridgeRef.current) {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: 'Prism host bridge is not initialized' },
      };
    }
    return bridgeRef.current.runSelfTestBridge();
  }, []);

  const handleAddLexemeEntry = useCallback((entry: LexemeEntry) => {
    setLexiconSpec((prev) => ({
      ...prev,
      entries: [...prev.entries, entry],
    }));
  }, []);

  const handleResetLexicon = useCallback(() => {
    setLexiconSpec(CORE_STE1_LEXICON_SPEC);
  }, []);

  const prismIdUri = useMemo(() => {
    if (!notaryKeypair) return 'uor://id/initializing';
    const digestHex = notaryKeypair.keyid.replace(/^sha256:/, '');
    return `uor://id/${digestHex.slice(0, 12)}`;
  }, [notaryKeypair]);

  return (
    <PrismConsoleShell
      activeRoute={activeRoute}
      onNavigate={navigate}
      scope={scope}
      onScopeChange={(nextScope) => {
        setScope(nextScope);
        setUriStatus(`Context switched to ${nextScope}`);
      }}
      theme={theme}
      onThemeChange={setTheme}
      prismIdUri={prismIdUri}
      onResolveUorUri={handleResolveUorUri}
      uriStatus={uriStatus}
    >
      <Layer0NotaryPage
        activeRoute={activeRoute}
        onNavigate={navigate}
        scope={scope}
        prismIdUri={prismIdUri}
        lexicon={lexicon}
        onAddLexemeEntry={handleAddLexemeEntry}
        onResetLexicon={handleResetLexicon}
        notaryKeypair={notaryKeypair}
        upstream={upstream}
        isSyncingUpstream={isSyncingUpstream}
        onSyncUpstream={() => void handleSyncUpstream()}
        bridgeEvents={bridgeEvents}
        onTestBridge={handleTestBridge}
        onAdmissionOutcome={handleAdmissionOutcome}
      />
    </PrismConsoleShell>
  );
}
