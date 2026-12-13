import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, ShieldAlert, ShieldCheck, Wrench } from 'lucide-react';
import { NULL_KAPPA } from '../kernel/crypto';
import {
  type OfflineVerificationResult,
  verifyNotarizedBundleOffline,
} from '../kernel/notaryPipeline';
import type {
  NotarizedLayer0Bundle,
  PinnedLexiconBundle,
  RawMcpManifest,
} from '../kernel/types';

interface OfflineVerifierViewProps {
  lexicon: PinnedLexiconBundle;
  initialBundle: NotarizedLayer0Bundle | null;
  initialRawManifest: RawMcpManifest | null;
}

export function OfflineVerifierView({
  lexicon,
  initialBundle,
  initialRawManifest,
}: OfflineVerifierViewProps) {
  const [bundleJson, setBundleJson] = useState<string>(() =>
    initialBundle ? JSON.stringify(initialBundle, null, 2) : ''
  );
  const [rawManifestJson, setRawManifestJson] = useState<string>(() =>
    initialRawManifest ? JSON.stringify(initialRawManifest, null, 2) : ''
  );
  const [includeRawReplay, setIncludeRawReplay] = useState<boolean>(true);
  const [verifyResult, setVerifyResult] = useState<OfflineVerificationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialBundle) {
      setBundleJson(JSON.stringify(initialBundle, null, 2));
    }
    if (initialRawManifest) {
      setRawManifestJson(JSON.stringify(initialRawManifest, null, 2));
    }
  }, [initialBundle, initialRawManifest]);

  const runVerification = async (
    targetBundleText = bundleJson,
    targetRawText = rawManifestJson,
    useReplay = includeRawReplay
  ) => {
    setErrorMsg(null);
    if (!targetBundleText.trim()) {
      setErrorMsg('Provide a NotarizedLayer0Bundle JSON receipt first.');
      setVerifyResult(null);
      return;
    }
    try {
      const parsedBundle = JSON.parse(targetBundleText) as NotarizedLayer0Bundle;
      let parsedRaw: RawMcpManifest | undefined;
      if (useReplay && targetRawText.trim()) {
        parsedRaw = JSON.parse(targetRawText) as RawMcpManifest;
      }
      const res = await verifyNotarizedBundleOffline(parsedBundle, lexicon, parsedRaw);
      setVerifyResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON input');
      setVerifyResult(null);
    }
  };

  useEffect(() => {
    if (initialBundle) {
      void runVerification(
        JSON.stringify(initialBundle, null, 2),
        initialRawManifest ? JSON.stringify(initialRawManifest, null, 2) : '',
        Boolean(initialRawManifest)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBundle]);

  const handleTamperLexiconPin = () => {
    if (!bundleJson.trim()) return;
    try {
      const parsed = JSON.parse(bundleJson) as NotarizedLayer0Bundle;
      const tampered: NotarizedLayer0Bundle = {
        ...parsed,
        envelope: {
          ...parsed.envelope,
          lexicon_kappa: NULL_KAPPA,
        },
      };
      const nextText = JSON.stringify(tampered, null, 2);
      setBundleJson(nextText);
      void runVerification(nextText, rawManifestJson, includeRawReplay);
    } catch {
      setErrorMsg('Cannot tamper invalid JSON bundle');
    }
  };

  const handleRestoreInitial = () => {
    if (!initialBundle) return;
    const origBundle = JSON.stringify(initialBundle, null, 2);
    const origRaw = initialRawManifest ? JSON.stringify(initialRawManifest, null, 2) : '';
    setBundleJson(origBundle);
    setRawManifestJson(origRaw);
    void runVerification(origBundle, origRaw, includeRawReplay);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Offline Blind Receipt Verifier
          </h1>
          <p className="max-w-2xl text-sm text-[var(--quiet)]">
            Independently verifies the DSSE v1 PAE signature, C2SP checkpoint root, 4-link causal
            kappa-chain, and locally replays Stage-0a + Stage-0b against raw manifests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTamperLexiconPin}
            disabled={!bundleJson.trim()}
            className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Tamper lexicon_kappa</span>
          </button>
          {initialBundle && (
            <button
              type="button"
              onClick={handleRestoreInitial}
              className="prism-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Receipt</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void runVerification()}
            className="prism-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs whitespace-nowrap"
          >
            <span>Verify Offline</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <section className="prism-card flex flex-col lg:col-span-6 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Notarized DSSE Bundle &amp; Optional Raw Manifest
            </h2>
            <label className="flex items-center gap-2 text-xs text-[var(--quiet)] cursor-pointer">
              <input
                type="checkbox"
                checked={includeRawReplay}
                onChange={(e) => setIncludeRawReplay(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--line)]"
              />
              <span>Replay Stage-0a/0b on raw frame</span>
            </label>
          </div>

          <div>
            <label htmlFor="verifier-bundle-json" className="block text-xs font-medium text-[var(--quiet)] mb-1.5">
              DSSE + C2SP Bundle JSON
            </label>
            <textarea
              id="verifier-bundle-json"
              value={bundleJson}
              onChange={(e) => setBundleJson(e.target.value)}
              rows={10}
              spellCheck={false}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 font-mono text-xs text-[var(--ink)] focus:bg-[var(--surface)]"
              placeholder="Mint a receipt in Admission Pipeline first or paste a NotarizedLayer0Bundle JSON..."
            />
          </div>

          {includeRawReplay && (
            <div>
              <label htmlFor="verifier-raw-json" className="block text-xs font-medium text-[var(--quiet)] mb-1.5">
                Local Raw Manifest JSON (for Stage-0a + Stage-0b replay)
              </label>
              <textarea
                id="verifier-raw-json"
                value={rawManifestJson}
                onChange={(e) => setRawManifestJson(e.target.value)}
                rows={6}
                spellCheck={false}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 font-mono text-xs text-[var(--ink)] focus:bg-[var(--surface)]"
              />
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="prism-badge-err rounded-[var(--radius-sm)] border border-[var(--line)] px-3.5 py-2.5 text-xs">
              {errorMsg}
            </div>
          )}
        </section>

        <section className="prism-card flex flex-col lg:col-span-6 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Offline Verification Report
          </h2>

          {!verifyResult ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-semibold text-[var(--ink)]">Ready for Offline Verification</p>
              <p className="mt-1 max-w-xs text-xs text-[var(--quiet)]">
                Admit a clean manifest in the Admission Pipeline or paste a signed receipt to inspect
                all cryptographic and lexical checks.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                data-testid="offline-verifier-banner"
                className={`rounded-[var(--radius-sm)] border border-[var(--line)] p-4 ${
                  verifyResult.verified ? 'prism-badge-ok' : 'prism-badge-err'
                }`}
              >
                <div className="flex items-start gap-3">
                  {verifyResult.verified ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-bold">
                      {verifyResult.verified
                        ? 'Verified 4-Link Causal Kappa-Chain (100% Offline)'
                        : 'Offline Verification Failed'}
                    </p>
                    <p className="mt-1 text-xs opacity-90">
                      {verifyResult.verified
                        ? 'Signature, C2SP root, lexicon pin, and SurfaceEnvelope v2 match deterministically.'
                        : verifyResult.failureReason}
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[var(--line)] rounded-[var(--radius-sm)] border border-[var(--line)]">
                {verifyResult.checks.map((chk) => (
                  <div key={chk.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {chk.passed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          {chk.label}
                        </span>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold ${
                          chk.passed ? 'prism-badge-ok' : 'prism-badge-err'
                        }`}
                      >
                        {chk.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <p className="mt-1 pl-6 font-mono text-xs text-[var(--quiet)] break-all">
                      {chk.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
