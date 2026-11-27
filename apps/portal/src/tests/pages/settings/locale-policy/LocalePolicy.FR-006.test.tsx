/**
 * FR-006 (BP-GLOBAL-AC-005): feature 24 is online-only. The portal queues,
 * caches and replays nothing for it, and an offline screen says nothing is
 * saved or queued.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { fetchLevelStructures, LOCALE_POLICY_OFFLINE_CAPABLE } from '@/lib/api/locale-policy';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';
import LocalePolicyPage from '@/pages/settings/locale-policy/LocalePolicyPage';
import { OFFLINE_NOTICE, OfflineBanner } from '@/pages/settings/locale-policy/LocalePolicyScreenState';
import { MemoryRouter } from 'react-router-dom';

// Paths below are relative to the feature directory, not to this test.
// vitest runs from apps/portal.
const FEATURE_DIR = join(process.cwd(), 'src', 'pages', 'settings', 'locale-policy');
const FEATURE_FILES = [
  '../../../lib/api/locale-policy.ts',
  './LevelStructuresPage.tsx',
  './SubjectVersionsPage.tsx',
  './LocalePolicyPage.tsx',
  './LocalePolicyScreenState.tsx',
];

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('FR-006 online-only: nothing queued, cached or replayed', () => {
  let onLine: PropertyDescriptor | undefined;
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    onLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
  });
  afterEach(() => {
    if (onLine) Object.defineProperty(window.navigator, 'onLine', onLine);
    else delete (window.navigator as unknown as Record<string, unknown>).onLine;
  });

  it('declares the feature not offline-capable', () => {
    expect(LOCALE_POLICY_OFFLINE_CAPABLE).toBe(false);
  });

  it('uses no offline queue, IndexedDB, localStorage, service worker or Cache Storage', () => {
    expect(FEATURE_FILES).toHaveLength(5);
    for (const source of [
      readFileSync(join(__dirname, '../../../../lib/api/locale-policy.ts'), 'utf8'),
      readFileSync(join(__dirname, '../../../../pages/settings/locale-policy/LevelStructuresPage.tsx'), 'utf8'),
      readFileSync(join(__dirname, '../../../../pages/settings/locale-policy/SubjectVersionsPage.tsx'), 'utf8'),
      readFileSync(join(__dirname, '../../../../pages/settings/locale-policy/LocalePolicyPage.tsx'), 'utf8'),
      readFileSync(join(__dirname, '../../../../pages/settings/locale-policy/LocalePolicyScreenState.tsx'), 'utf8'),
    ]) {
      expect(source).not.toMatch(/offlineQueue|enqueue|indexedDB|idb-keyval|localStorage|sessionStorage|serviceWorker|caches\.open|supabase/i);
    }
    expect(FEATURE_DIR).toMatch(/locale-policy$/);
  });

  it('behaviour: every feature screen and the API reader write no Web Storage while they render and read', async () => {
    // The test setup installs an in-memory Storage on window; spy the live stores.
    const spies = [window.localStorage, window.sessionStorage].flatMap((store) => [
      vi.spyOn(store, 'setItem'),
      vi.spyOn(store, 'getItem'),
    ]);
    try {
      renderScreen(<MemoryRouter><LocalePolicyPage /></MemoryRouter>);
      renderScreen(<LevelStructuresPage />);
      renderScreen(<SubjectVersionsPage />);
      render(<OfflineBanner online={false} />);
      expect(screen.getAllByText(OFFLINE_NOTICE).length).toBeGreaterThan(0);
      mockGet.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
      await fetchLevelStructures(ORG);
      expect(mockGet).toHaveBeenCalledTimes(1);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it('shows the offline state and makes no request while offline', () => {
    renderScreen(<LevelStructuresPage />);
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('subjects screen also stays offline with no request', () => {
    renderScreen(<SubjectVersionsPage />);
    expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('registers no service worker, IndexedDB or Cache Storage while the screens render offline', () => {
    const w = window as unknown as Record<string, unknown>;
    const idb = vi.fn();
    const cachesOpen = vi.fn();
    const register = vi.fn();
    const prevIdb = w.indexedDB;
    const prevCaches = w.caches;
    w.indexedDB = { open: idb };
    w.caches = { open: cachesOpen };
    const sw = Object.getOwnPropertyDescriptor(window.navigator, 'serviceWorker');
    Object.defineProperty(window.navigator, 'serviceWorker', { configurable: true, value: { register } });
    try {
      renderScreen(<LevelStructuresPage />);
      renderScreen(<SubjectVersionsPage />);
      expect(idb).not.toHaveBeenCalled();
      expect(cachesOpen).not.toHaveBeenCalled();
      expect(register).not.toHaveBeenCalled();
      expect(mockPost).not.toHaveBeenCalled();
    } finally {
      w.indexedDB = prevIdb;
      w.caches = prevCaches;
      if (sw) Object.defineProperty(window.navigator, 'serviceWorker', sw);
      else delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;
    }
  });
});
