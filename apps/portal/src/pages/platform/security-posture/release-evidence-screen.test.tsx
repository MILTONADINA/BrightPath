/**
 * Feature 80 FR-023.c: the records screen for a holder of an evidence duty
 * without the key capability: pages, a release picked from the published list,
 * a correction naming its target, and one intent id per content.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const admitted = new Set(['security.release_evidence.read']);
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted }),
}));
const requestStepUp = vi.fn();
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp }) }));

import PlatformSecurityPosture from './PlatformSecurityPosture';

const refusal = (status: number, code: string) => ({
  response: { status, headers: {}, data: { error: { code } } },
});

const RECORD = {
  id: '6f1c2a10-0000-4000-8000-000000000001',
  release_manifest_digest: 'a'.repeat(64),
  artifact_digest: 'b'.repeat(64),
  surface: 'portal',
  tree_hash: 'c'.repeat(40),
  kind: 'SBOM',
  result: 'FAIL',
  population_count: 3,
  captured_at: '2026-12-01T00:00:00.000Z',
  supersedes_id: null,
  superseded_by_id: null,
};
const RELEASE = {
  release_manifest_digest: 'a'.repeat(64),
  manifest_id: 'release-1',
  generation: 1,
  artifact_digest: 'b'.repeat(64),
};

let releases: () => Promise<unknown>;
let records: () => Promise<unknown>;

const page = (items: unknown[], next_cursor: string | null = null) =>
  Promise.resolve({ data: { items, next_cursor } });

function renderPage() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/security/keys') return Promise.reject(refusal(403, 'SECURITY.CAPABILITY.DENIED'));
    if (url === '/security/release-evidence') return Promise.reject(refusal(503, 'SECURITY.EVIDENCE.MISSING'));
    if (url === '/security/release-evidence/records') return records();
    if (url === '/security/release-evidence/releases') return releases();
    return Promise.reject(new Error(`unexpected ${url}`));
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlatformSecurityPosture />
    </QueryClientProvider>,
  );
}

const sent = () => mockPost.mock.calls.map(([, body]) => body as Record<string, unknown>);

describe('FR-023.c release evidence screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
    requestStepUp.mockResolvedValue(true);
    mockPost.mockResolvedValue({ data: {} });
    releases = () => page([RELEASE]);
    records = () => page([RECORD]);
  });

  it('with no published release it says so and cannot send', async () => {
    releases = () => page([]);
    renderPage();
    expect(await screen.findByText(/No release manifest has been published/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record evidence' })).toBeDisabled();
  });

  it('records against a picked release and keeps the intent id through a lost answer', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce({});
    renderPage();
    await user.click(await screen.findByRole('button', { name: /release-1/ }));
    await user.type(screen.getByLabelText('Source tree hash'), 'd'.repeat(40));
    await user.type(screen.getByLabelText('Population checked'), '7');
    const submit = screen.getByRole('button', { name: 'Record evidence' });
    await user.click(submit);
    expect(await screen.findByText(/It is not known whether this was recorded/)).toBeInTheDocument();
    // An undone edit is the same content.
    await user.type(screen.getByLabelText('Population checked'), '1{Backspace}');
    await user.click(submit);
    expect(await screen.findByText('The record was stored.')).toBeInTheDocument();
    const [first, second] = sent();
    expect(second).toEqual(first);
    expect(first).toMatchObject({
      release_manifest_digest: RELEASE.release_manifest_digest,
      artifact_digest: RELEASE.artifact_digest,
      surface: 'backend',
      population_count: 7,
    });
    expect(requestStepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
    expect(mockPost.mock.calls[0][2]).toMatchObject({
      headers: { 'Idempotency-Key': first.intent_id },
      ownSecondFactorStep: true,
    });
  });

  it.each([
    ['a 5xx', refusal(503, 'INTERNAL_SERVER_ERROR'), /It is not known whether this was recorded/],
    ['a 408', refusal(408, 'REQUEST_TIMEOUT'), /It is not known whether this was recorded/],
    ['a lost answer', { code: 'ERR_NETWORK' }, /It is not known whether this was recorded/],
    ['a coded 4xx refusal', refusal(409, 'RELEASE.STATE.CONFLICT'), /already been replaced/],
  ])('INV-VERIFY-191 after %s the same content is sent under the same intent', async (_case, failure, words) => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(failure);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Correct this record' }));
    const submit = screen.getByRole('button', { name: 'Record correction' });
    await user.click(submit);
    expect(await screen.findByText(words)).toBeInTheDocument();
    await user.click(submit);
    await waitFor(() => expect(sent()).toHaveLength(2));
    expect(sent()[1]).toEqual(sent()[0]);
  });

  it('a correction names its target and keeps its surface, kind, artifact and release', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Correct this record' }));
    expect(screen.getByRole('combobox', { name: 'Record surface' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: 'Record correction' }));
    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]).toMatchObject({
      supersedes_id: RECORD.id,
      surface: 'portal',
      kind: 'SBOM',
      artifact_digest: RECORD.artifact_digest,
      release_manifest_digest: RECORD.release_manifest_digest,
    });
  });

  it('a cancelled confirmation sends nothing', async () => {
    const user = userEvent.setup();
    requestStepUp.mockResolvedValue(false);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Correct this record' }));
    await user.click(screen.getByRole('button', { name: 'Record correction' }));
    expect(await screen.findByText(/Nothing was sent/)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('a read refused for the second factor is confirmed and read again', async () => {
    const user = userEvent.setup();
    records = () => Promise.reject(refusal(403, 'SECURITY.STEP_UP.REQUIRED'));
    renderPage();
    const confirm = await screen.findByRole('button', { name: 'Confirm it is you' });
    records = () => page([RECORD], RECORD.id);
    await user.click(confirm);
    expect(await screen.findByRole('button', { name: 'Next page' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith(
        '/security/release-evidence/records',
        expect.objectContaining({ params: { limit: 25, cursor: RECORD.id } }),
      ),
    );
  });

  it('offline it cannot send', async () => {
    online.value = false;
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Correct this record' }));
    expect(screen.getByRole('button', { name: 'Record correction' })).toBeDisabled();
  });
});
