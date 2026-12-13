import { useCallback, useEffect, useState } from 'react';
import { AdmissionWorkbench } from '../components/AdmissionWorkbench';
import { ConformanceDrillsView } from '../components/ConformanceDrillsView';
import { OfflineVerifierView } from '../components/OfflineVerifierView';
import { PinnedLexiconView } from '../components/PinnedLexiconView';
import type { Layer0Route } from '../components/PrismConsoleShell';
import { PrismIntegrationView } from '../components/PrismIntegrationView';
import type { EphemeralNotaryKeypair } from '../kernel/crypto';
import { runLayer0AdmissionAndNotarize } from '../kernel/notaryPipeline';
import type {
  AdmissionPipelineResult,
  AdmissionProfile,
  LexemeEntry,
  NotarizedLayer0Bundle,
  PinnedLexiconBundle,
  RawMcpManifest,
} from '../kernel/types';
import { GOLDEN_VECTORS } from '../kernel/vectorsAndDrills';
import type { JsonRpcResponse } from '../prism/mcpDispatcher';
import type {
  BridgeEventLogEntry,
  PrismUpstreamSummary,
} from '../prism/prismBridge';
import { UorSte1Page } from './UorSte1Page';

export const LAYER0_PAGE_DESCRIPTOR = {
  id: 'layer0-notary',
  title: 'Layer-0 Blind Notary',
  section: 'System',
  hash: '#layer0-notary',
  uorUri: 'uor://uor/layer0-notary',
} as const;

export interface Layer0NotaryPageProps {
  activeRoute: Layer0Route;
  onNavigate: (route: Layer0Route) => void;
  scope: string;
  prismIdUri: string;
  lexicon: PinnedLexiconBundle | null;
  onAddLexemeEntry: (entry: LexemeEntry) => void;
  onResetLexicon: () => void;
  notaryKeypair: EphemeralNotaryKeypair | null;
  upstream: PrismUpstreamSummary | null;
  isSyncingUpstream: boolean;
  onSyncUpstream: () => void;
  bridgeEvents: readonly BridgeEventLogEntry[];
  onTestBridge: () => Promise<JsonRpcResponse>;
  onAdmissionOutcome?: (outcome: AdmissionPipelineResult) => void;
}

export function Layer0NotaryPage({
  activeRoute,
  onNavigate,
  scope,
  prismIdUri,
  lexicon,
  onAddLexemeEntry,
  onResetLexicon,
  notaryKeypair,
  upstream,
  isSyncingUpstream,
  onSyncUpstream,
  bridgeEvents,
  onTestBridge,
  onAdmissionOutcome,
}: Layer0NotaryPageProps) {
  const [profile, setProfile] = useState<AdmissionProfile>('Ste1StrictV1');
  const [manifestText, setManifestText] = useState<string>(() =>
    JSON.stringify(GOLDEN_VECTORS[0].manifest, null, 2)
  );
  const [simulateInvalidUtf8, setSimulateInvalidUtf8] = useState<boolean>(false);
  const [result, setResult] = useState<AdmissionPipelineResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [treeSize, setTreeSize] = useState<number>(1);

  const [verifierBundle, setVerifierBundle] = useState<NotarizedLayer0Bundle | null>(null);
  const [verifierRawManifest, setVerifierRawManifest] = useState<RawMcpManifest | null>(null);

  const executePipeline = useCallback(
    async (
      targetText = manifestText,
      targetProfile = profile,
      targetLexicon = lexicon,
      targetInvalidUtf8 = simulateInvalidUtf8
    ) => {
      if (!targetLexicon || !notaryKeypair) return;
      setParseError(null);
      setIsRunning(true);

      try {
        const parsed = JSON.parse(targetText) as RawMcpManifest;
        if (!parsed || !Array.isArray(parsed.tools)) {
          setParseError('Manifest JSON must contain a top-level "tools" array.');
          setIsRunning(false);
          return;
        }

        const nextTreeSize = treeSize + 1;
        const outcome = await runLayer0AdmissionAndNotarize(parsed, {
          profile: targetProfile,
          lexicon: targetLexicon,
          keypair: notaryKeypair,
          treeSize: nextTreeSize,
          rawUtf8Bytes: targetInvalidUtf8
            ? new Uint8Array([0xff, 0xfe, 0x80])
            : undefined,
        });

        setResult(outcome);
        onAdmissionOutcome?.(outcome);
        if (outcome.admitted) {
          setTreeSize(nextTreeSize);
        }
      } catch (err) {
        setParseError(err instanceof Error ? err.message : 'Invalid manifest JSON');
      } finally {
        setIsRunning(false);
      }
    },
    [lexicon, manifestText, notaryKeypair, onAdmissionOutcome, profile, simulateInvalidUtf8, treeSize]
  );

  // Run initial evaluation once kernel initializes
  useEffect(() => {
    if (lexicon && notaryKeypair && !result) {
      void executePipeline(manifestText, profile, lexicon, false);
    }
  }, [lexicon, notaryKeypair, result, executePipeline, manifestText, profile]);

  const handleProfileChange = (nextProfile: AdmissionProfile) => {
    setProfile(nextProfile);
    if (lexicon && notaryKeypair) {
      void executePipeline(manifestText, nextProfile, lexicon, simulateInvalidUtf8);
    }
  };

  const handleSendToVerifier = (
    bundle: NotarizedLayer0Bundle,
    rawManifest: RawMcpManifest
  ) => {
    setVerifierBundle(bundle);
    setVerifierRawManifest(rawManifest);
    onNavigate('verifier');
  };

  const handleInspectVector = (
    vecManifest: RawMcpManifest,
    vecProfile: AdmissionProfile
  ) => {
    const text = JSON.stringify(vecManifest, null, 2);
    setSimulateInvalidUtf8(false);
    setProfile(vecProfile);
    setManifestText(text);
    onNavigate('workbench');
    void executePipeline(text, vecProfile, lexicon, false);
  };

  if (!lexicon || !notaryKeypair) {
    return (
      <div className="prism-card p-12 text-center text-sm text-[var(--quiet)]">
        Compiling pinned STE1 lexicon and initializing Layer-0 Ed25519 notary keys...
      </div>
    );
  }

  return (
    <>
      {activeRoute === 'workbench' && (
        <AdmissionWorkbench
          lexicon={lexicon}
          profile={profile}
          onProfileChange={handleProfileChange}
          manifestText={manifestText}
          onManifestTextChange={setManifestText}
          onLoadPreset={(nextText, nextProfile) => {
            setSimulateInvalidUtf8(false);
            setProfile(nextProfile);
            setManifestText(nextText);
            void executePipeline(nextText, nextProfile, lexicon, false);
          }}
          simulateInvalidUtf8={simulateInvalidUtf8}
          onSimulateInvalidUtf8Change={setSimulateInvalidUtf8}
          result={result}
          parseError={parseError}
          isRunning={isRunning}
          onRunPipeline={() => void executePipeline()}
          onSendToVerifier={handleSendToVerifier}
        />
      )}

      {activeRoute === 'ste1' && (
        <UorSte1Page
          lexicon={lexicon}
          onNavigate={onNavigate}
        />
      )}

      {activeRoute === 'verifier' && (
        <OfflineVerifierView
          lexicon={lexicon}
          initialBundle={verifierBundle ?? result?.bundle ?? null}
          initialRawManifest={verifierRawManifest}
        />
      )}

      {activeRoute === 'lexicon' && (
        <PinnedLexiconView
          lexicon={lexicon}
          onAddEntry={onAddLexemeEntry}
          onResetLexicon={onResetLexicon}
        />
      )}

      {activeRoute === 'conformance' && (
        <ConformanceDrillsView
          lexicon={lexicon}
          onInspectVector={handleInspectVector}
        />
      )}

      {activeRoute === 'integration' && (
        <PrismIntegrationView
          lexicon={lexicon}
          prismIdUri={prismIdUri}
          scope={scope}
          upstream={upstream}
          isSyncingUpstream={isSyncingUpstream}
          onSyncUpstream={onSyncUpstream}
          bridgeEvents={bridgeEvents}
          onTestBridge={onTestBridge}
        />
      )}
    </>
  );
}
