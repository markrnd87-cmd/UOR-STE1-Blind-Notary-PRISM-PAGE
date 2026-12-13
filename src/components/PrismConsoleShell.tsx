import { useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';

export type PrismThemeMode = 'auto' | 'light' | 'dark' | 'high-contrast';

export type Layer0Route =
  | 'workbench'
  | 'ste1'
  | 'verifier'
  | 'lexicon'
  | 'conformance'
  | 'integration';

export interface PrismConsoleShellProps {
  activeRoute: Layer0Route;
  onNavigate: (route: Layer0Route) => void;
  scope: string;
  onScopeChange: (scope: string) => void;
  theme: PrismThemeMode;
  onThemeChange: (theme: PrismThemeMode) => void;
  prismIdUri: string;
  onResolveUorUri: (uri: string) => void;
  uriStatus: string | null;
  children: ReactNode;
}

const PRISM_DIAMOND_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%2338bdf8'/%3E%3Cstop offset='50%25' stop-color='%23818cf8'/%3E%3Cstop offset='100%25' stop-color='%2334d399'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpolygon points='16,2 30,16 16,30 2,16' fill='url(%23g)'/%3E%3Cpolygon points='16,7 25,16 16,25 7,16' fill='%230a0a0a' opacity='.55'/%3E%3C/svg%3E";

export function PrismConsoleShell({
  activeRoute,
  onNavigate,
  scope,
  onScopeChange,
  theme,
  onThemeChange,
  prismIdUri,
  onResolveUorUri,
  uriStatus,
  children,
}: PrismConsoleShellProps) {
  const [uriInput, setUriInput] = useState('uor://uor/layer0-notary');

  const handleUriSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onResolveUorUri(uriInput);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <a href="#main-content" className="skip-link">
        Skip to workspace
      </a>

      {/* Top 3px Prism Spectrum Rule */}
      <div className="spectrum-rule" aria-hidden="true" />

      {/* Prism Suite Switcher */}
      <nav className="prism-nav" aria-label="Prism Suite Switcher">
        <a
          href="https://prism.uor.foundation/#organizations"
          target="_blank"
          rel="noreferrer"
        >
          UOR Foundation
        </a>
        <a
          href="https://prism.uor.foundation/#organizations"
          target="_blank"
          rel="noreferrer"
        >
          Prism Messages
        </a>
        <a
          href="https://prism.uor.foundation/#catalog"
          target="_blank"
          rel="noreferrer"
        >
          Prism Forge
        </a>
        <a
          href="https://prism.uor.foundation/#organizations"
          target="_blank"
          rel="noreferrer"
        >
          Prism Social
        </a>
        <a
          href="https://prism.uor.foundation/#overview"
          target="_blank"
          rel="noreferrer"
        >
          Prism Console
        </a>
        <a
          href="#layer0-notary"
          aria-current={activeRoute !== 'ste1' ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('workbench');
          }}
        >
          Layer-0 Notary
        </a>
        <a
          href="#uor-ste1"
          aria-current={activeRoute === 'ste1' ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('ste1');
          }}
        >
          UOR-STE1
        </a>
        <button
          type="button"
          onClick={() => onNavigate('integration')}
          style={{ marginLeft: 'auto' }}
        >
          Brand &amp; Compatibility
        </button>
      </nav>

      {/* Prism Console Topbar */}
      <header className="prism-topbar">
        <div className="flex items-center gap-3 shrink-0">
          <img
            src={PRISM_DIAMOND_SVG}
            alt=""
            width={28}
            height={28}
            className="block h-7 w-7 shrink-0"
          />
          <div>
            <strong className="block text-sm font-bold leading-tight text-[var(--header-ink)]">
              Prism Console
            </strong>
            <div className="font-mono text-xs text-[var(--header-ink)] opacity-85">
              uor/layer0-notary
            </div>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 text-xs sm:w-auto min-w-0">
          <label className="flex max-w-full min-w-0 items-center gap-1.5 text-[var(--header-ink)]">
            <span className="font-medium opacity-90 shrink-0">Scope</span>
            <select
              aria-label="Organization context"
              value={scope}
              onChange={(e) => onScopeChange(e.target.value)}
              className="min-w-0 max-w-[calc(100vw-6.5rem)] sm:max-w-xs truncate"
            >
              <option value="uor://uor/layer0-notary">Layer-0 Notary (uor://uor/layer0-notary)</option>
              <option value="uor://uor">Kernel Scope (uor://uor)</option>
              <option value="uor://uor/ste1">STE1 Lexicon (uor://uor/ste1)</option>
            </select>
          </label>

          <form onSubmit={handleUriSubmit} className="flex max-w-full min-w-0 items-center gap-1.5">
            <input
              aria-label="Resolve uor URI"
              value={uriInput}
              onChange={(e) => setUriInput(e.target.value)}
              placeholder="uor://uor/layer0-notary"
              className="w-44 max-w-[calc(100vw-6rem)] sm:w-52 font-mono"
            />
            <button
              type="submit"
              className="rounded-[var(--radius-sm)] border border-white/30 bg-white/15 px-2.5 py-1.5 font-semibold text-[var(--header-ink)] hover:bg-white/25 whitespace-nowrap shrink-0"
            >
              Go
            </button>
          </form>

          <label className="flex items-center gap-1.5 text-[var(--header-ink)]">
            <span className="font-medium opacity-90">Theme</span>
            <select
              aria-label="Color theme"
              value={theme}
              onChange={(e) => onThemeChange(e.target.value as PrismThemeMode)}
            >
              <option value="auto">Auto</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="high-contrast">High Contrast</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => onNavigate('integration')}
            title="Active Ed25519 Notary Prism ID"
            className="rounded-full border border-white/30 bg-white/10 px-2.5 py-1 font-mono text-xs text-[var(--header-ink)] hover:bg-white/20 whitespace-nowrap"
          >
            {prismIdUri}
          </button>
        </div>
      </header>

      {/* Two-Column Prism Console Shell */}
      <div className="prism-shell">
        <nav className="prism-rail" aria-label="Prism Console Navigation">
          <div className="prism-rail-heading">Layer-0 Admission</div>
          <a
            href="#layer0-notary"
            className="prism-rail-link"
            aria-current={activeRoute === 'workbench' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('workbench');
            }}
          >
            Admission Pipeline
          </a>
          <a
            href="#uor-ste1"
            className="prism-rail-link"
            aria-current={activeRoute === 'ste1' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('ste1');
            }}
          >
            UOR-STE1 Spec &amp; Skill
          </a>
          <a
            href="#layer0-verifier"
            className="prism-rail-link"
            aria-current={activeRoute === 'verifier' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('verifier');
            }}
          >
            Offline Verifier
          </a>
          <a
            href="#layer0-lexicon"
            className="prism-rail-link"
            aria-current={activeRoute === 'lexicon' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('lexicon');
            }}
          >
            Pinned Lexicon
          </a>
          <a
            href="#layer0-conformance"
            className="prism-rail-link"
            aria-current={activeRoute === 'conformance' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('conformance');
            }}
          >
            Conformance &amp; Drills
          </a>

          <div className="prism-rail-heading">System &amp; Host</div>
          <a
            href="#layer0-integration"
            className="prism-rail-link"
            aria-current={activeRoute === 'integration' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('integration');
            }}
          >
            Prism Page Manifest
          </a>
          <a
            href="https://prism.uor.foundation/"
            target="_blank"
            rel="noreferrer"
            className="prism-rail-link"
          >
            <span>Prism Console</span>
            <ExternalLink className="h-3.5 w-3.5 text-[var(--quiet)] shrink-0" />
          </a>
        </nav>

        <main id="main-content" className="prism-workspace">
          {uriStatus && (
            <div
              role="status"
              className="mb-4 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs text-[var(--quiet)]"
            >
              {uriStatus}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
