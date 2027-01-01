/**
 * US-80.4 Exact-artifact provenance (BP-BLUEPRINT-0430-AC-001), portal row:
 * the operator posture view reports the verified artifact digest only after a
 * passing deployment verification, and missing, incomplete, failing or
 * zero-population evidence always renders as a failure, never a pass.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import PlatformSecurityPosture from './PlatformSecurityPosture';
import { evidenceRows, evidenceVerdict } from './security-posture-model';
import type { ReleaseEvidence } from './security-posture-api';

const DIGEST = 'sha256:1111111111111111111111111111111111111111111111111111111111111111';
const NOW = '2026-11-10T10:00:00.000Z';
const pass = (kind: string) => ({ kind, result: 'PASS', population_count: 12, captured_at: NOW });

const COMPLETE: ReleaseEvidence = {
  surface: 'backend',
  verified_artifact_digest: DIGEST,
  tree_hash: 'a'.repeat(40),
  catalogue_digest: 'b'.repeat(64),
  evidence: ['SCAN', 'PROVENANCE', 'SBOM', 'HEADERS', 'DEPLOYMENT'].map(pass),
  complete: true,
};

function apiError(status: number, code: string | null) {
  return { response: { status, headers: {}, data: { success: false, data: null, error: { code } } } };
}

let evidenceResponse: () => Promise<unknown>;

function routeGets() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/security/keys') return Promise.resolve({ data: { items: [], next_cursor: null } });
    if (url.startsWith('/security/release-evidence/')) return Promise.resolve({ data: { items: [], next_cursor: null } });
    if (url === '/security/release-evidence') return evidenceResponse();
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlatformSecurityPosture />
    </QueryClientProvider>,
  );
}

describe('US-80.4 exact-artifact provenance (portal posture view)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
    evidenceResponse = () => Promise.resolve({ data: COMPLETE });
    routeGets();
  });

  it('BP-BLUEPRINT-0430-AC-001: the exact tested artifact is shown with its verified digest only when complete', async () => {
    renderPage();
    expect(await screen.findByText('All required evidence passed for this artifact.')).toBeInTheDocument();
    expect(screen.getByText(DIGEST)).toBeInTheDocument();
    expect(screen.getByText('a'.repeat(40))).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(
      '/security/release-evidence',
      expect.objectContaining({ params: { surface: 'backend' } }),
    );
  });

  it('BP-BLUEPRINT-0430-AC-001: a rebuilt or wrong-branch artifact (no passing deployment verification) is a failure', async () => {
    evidenceResponse = () =>
      Promise.resolve({
        data: {
          ...COMPLETE,
          verified_artifact_digest: null,
          complete: false,
          evidence: [...COMPLETE.evidence.slice(0, 4), { ...pass('DEPLOYMENT'), result: 'FAIL' }],
        },
      });
    renderPage();
    expect(await screen.findByText('Evidence is incomplete or failing. Treat this release as blocked.')).toBeInTheDocument();
    expect(screen.getByText('Not verified after activation')).toBeInTheDocument();
    expect(screen.queryByText(DIGEST)).not.toBeInTheDocument();
    expect(screen.queryByText('All required evidence passed for this artifact.')).not.toBeInTheDocument();
  });

  it('missing evidence (SECURITY.EVIDENCE.MISSING) renders the empty state as a failure, not a pass', async () => {
    evidenceResponse = () => Promise.reject(apiError(503, 'SECURITY.EVIDENCE.MISSING'));
    renderPage();
    expect(await screen.findByText('No evidence recorded for this artifact')).toBeInTheDocument();
    expect(screen.getByText('No scan evidence for this artifact. Treat this release as blocked.')).toBeInTheDocument();
    expect(screen.queryByText('All required evidence passed for this artifact.')).not.toBeInTheDocument();
  });

  it('an empty evidence list is also the failure empty state', async () => {
    evidenceResponse = () => Promise.resolve({ data: { ...COMPLETE, evidence: [], complete: false } });
    renderPage();
    expect(await screen.findByText('No evidence recorded for this artifact')).toBeInTheDocument();
  });

  it('a missing kind and a zero scanned population are each shown as failing with text, not colour only', () => {
    const rows = evidenceRows({
      ...COMPLETE,
      evidence: [{ ...pass('SCAN'), population_count: 0 }, pass('PROVENANCE'), pass('SBOM'), pass('DEPLOYMENT')],
    });
    expect(rows.find((r) => r.kind === 'SCAN')).toMatchObject({ tone: 'fail', label: 'Fail' });
    expect(rows.find((r) => r.kind === 'HEADERS')).toMatchObject({ tone: 'fail', label: 'No evidence' });
    expect(rows.find((r) => r.kind === 'PROVENANCE')).toMatchObject({ tone: 'pass', label: 'Pass' });
  });

  it('the verdict passes only for a complete summary with a verified digest', () => {
    expect(evidenceVerdict(COMPLETE).tone).toBe('pass');
    expect(evidenceVerdict({ ...COMPLETE, complete: false }).tone).toBe('fail');
    expect(evidenceVerdict({ ...COMPLETE, verified_artifact_digest: null }).tone).toBe('fail');
    expect(evidenceVerdict({ ...COMPLETE, evidence: [] }).tone).toBe('fail');
  });

  it('switching surface reads that surface only', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('All required evidence passed for this artifact.');
    await user.click(screen.getByRole('combobox', { name: 'Surface' }));
    await user.click(screen.getByRole('option', { name: 'Portal' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith(
        '/security/release-evidence',
        expect.objectContaining({ params: { surface: 'portal' } }),
      ),
    );
  });

  it('an evidence read failure shows an error alert carrying the correlation id that was sent', async () => {
    evidenceResponse = () => Promise.reject(apiError(500, 'INTERNAL_ERROR'));
    renderPage();
    expect(await screen.findByText('This information could not be loaded')).toBeInTheDocument();
    const call = mockGet.mock.calls.find(([url]) => url === '/security/release-evidence');
    const sentId = (call?.[1] as { headers: Record<string, string> }).headers['X-Request-Id'];
    expect(sentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText(sentId)).toBeInTheDocument();
  });
});
