/**
 * US-80.2 Secrets live only in approved server stores (BP-BLUEPRINT-0428-AC-001),
 * portal row: the operator posture view never displays a secret value (only
 * key ids and 12-character fingerprint prefixes), rotation goes through the
 * approved store with a two-person, idempotent, online-only request/approve
 * pair, the inventory is never fabricated client-side, and denial, step-up and
 * offline states are explicit.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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

// The denied page is for a caller the projection answers no evidence duty.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set<string>() }),
}));

import PlatformSecurityPosture from './PlatformSecurityPosture';
import { SecretInventoryPanel } from './SecretInventoryPanel';
import { toInventoryRow } from './SecretInventoryPanel.helpers';
import { summariseKeys } from './security-posture-model';
import type { KeyVersion } from './security-posture-api';

const CANARY = 'CANARY-SECRET-VALUE-DO-NOT-RENDER-0428';
const ROTATION_ID = '6f1c2a10-0000-4000-8000-000000000001';

const version = (over: Partial<KeyVersion>): KeyVersion => ({
  purpose: 'BFF_SESSION_CUSTODY',
  key_id: 'bff-2026-11',
  state: 'ACTIVE',
  fingerprint_prefix: 'abcdef012345',
  created_at: '2026-10-01T00:00:00.000Z',
  rotated_at: null,
  retire_after: null,
  key_version_age_days: 30,
  ...over,
});

const KEYS = [
  version({}),
  version({ key_id: 'bff-2026-08', state: 'DECRYPT_ONLY', fingerprint_prefix: '0123456789ab', key_version_age_days: 120 }),
  // A longer value than a prefix must never be rendered beyond 12 characters.
  version({ purpose: 'FIELD_ENCRYPTION', key_id: 'field-v1', fingerprint_prefix: `fedcba987654${CANARY}` }),
];

function apiError(status: number, code: string | null) {
  return { response: { status, headers: {}, data: { success: false, data: null, error: { code } } } };
}

let keysResponse: () => Promise<unknown>;

function renderPage() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/security/keys') return keysResponse();
    if (url.startsWith('/security/release-evidence/')) return Promise.resolve({ data: { items: [], next_cursor: null } });
    if (url === '/security/release-evidence') return Promise.reject(apiError(503, 'SECURITY.EVIDENCE.MISSING'));
    return Promise.reject(new Error(`unexpected ${url}`));
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlatformSecurityPosture />
    </QueryClientProvider>,
  );
}

describe('US-80.2 secrets live only in approved server stores (portal posture view)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
    keysResponse = () => Promise.resolve({ data: { items: KEYS, next_cursor: null } });
  });

  it('BP-BLUEPRINT-0428-AC-001: no secret canary appears; only key ids and 12-character fingerprint prefixes render', async () => {
    const { container } = renderPage();
    expect(await screen.findByText('abcdef012345')).toBeInTheDocument();
    expect(screen.getByText('fedcba987654')).toBeInTheDocument();
    expect(container.textContent).not.toContain(CANARY);
    expect(screen.getAllByText('bff-2026-11').length).toBeGreaterThan(0);
  });

  it('BP-BLUEPRINT-0428-AC-001: rotation is requested through the approved store with intent_id equal to the Idempotency-Key and no material', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({
      data: {
        id: ROTATION_ID,
        purpose: 'BFF_SESSION_CUSTODY',
        requested_key_id: 'bff-2027-02',
        status: 'PENDING_APPROVAL',
        requested_at: '2026-11-10T00:00:00.000Z',
        approved_at: null,
      },
    });
    renderPage();
    await screen.findByText('abcdef012345');
    fireEvent.change(screen.getByLabelText('New key id'), { target: { value: 'bff-2027-02' } });
    fireEvent.change(screen.getByLabelText('Fingerprint prefix'), { target: { value: '00ff00ff00ff' } });
    await user.click(screen.getByRole('button', { name: 'Request rotation' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as [string, Record<string, unknown>, { headers: Record<string, string> }];
    expect(url).toBe('/security/keys/rotate');
    expect(Object.keys(body).sort()).toEqual(['fingerprint_prefix', 'intent_id', 'purpose', 'requested_key_id']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(ROTATION_ID)).toBeInTheDocument();
  });

  it('an invalid fingerprint prefix or key id is refused client-side and nothing is sent', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('abcdef012345');
    fireEvent.change(screen.getByLabelText('New key id'), { target: { value: 'bad id!' } });
    fireEvent.change(screen.getByLabelText('Fingerprint prefix'), { target: { value: 'XYZ' } });
    await user.click(screen.getByRole('button', { name: 'Request rotation' }));
    expect(screen.getByText('Use exactly 12 lowercase hexadecimal characters.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('second-person approval posts to the rotation id with its own idempotent intent', async () => {
    const user = userEvent.setup();
    mockPost.mockResolvedValue({ data: { id: ROTATION_ID, status: 'APPLIED' } });
    renderPage();
    await screen.findByText('abcdef012345');
    fireEvent.change(screen.getByLabelText('Rotation request id'), { target: { value: ROTATION_ID } });
    await user.click(screen.getByRole('button', { name: 'Approve rotation' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as [string, { intent_id: string }, { headers: Record<string, string> }];
    expect(url).toBe(`/security/keys/rotations/${ROTATION_ID}/approve`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Rotation approved and applied.')).toBeInTheDocument();
  });

  it('self-approval and step-up refusals are explained, never shown as success', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValueOnce(apiError(403, 'SECURITY.ROTATION.SELF_APPROVAL'));
    renderPage();
    await screen.findByText('abcdef012345');
    fireEvent.change(screen.getByLabelText('Rotation request id'), { target: { value: ROTATION_ID } });
    await user.click(screen.getByRole('button', { name: 'Approve rotation' }));
    expect(await screen.findByText('A different operator must approve this rotation.')).toBeInTheDocument();
    mockPost.mockRejectedValueOnce(apiError(403, 'SECURITY.STEP_UP.REQUIRED'));
    await user.click(screen.getByRole('button', { name: 'Approve rotation' }));
    expect(await screen.findByText('Confirm your identity again (step-up) and retry within 5 minutes.')).toBeInTheDocument();
    expect(screen.queryByText('Rotation approved and applied.')).not.toBeInTheDocument();
  });

  it('a lost response reports an unknown outcome and re-reads the posture', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue({ message: 'Network Error' });
    renderPage();
    await screen.findByText('abcdef012345');
    fireEvent.change(screen.getByLabelText('Rotation request id'), { target: { value: ROTATION_ID } });
    await user.click(screen.getByRole('button', { name: 'Approve rotation' }));
    expect(await screen.findByText('Rotation status unknown; check the posture page.')).toBeInTheDocument();
    await waitFor(() =>
      expect(mockGet.mock.calls.filter(([url]) => url === '/security/keys').length).toBeGreaterThan(1),
    );
  });

  it('offline shows the banner and disables rotation and approval (online-only)', async () => {
    online.value = false;
    renderPage();
    expect(
      screen.getByText('You are offline. Rotation and approval are online-only and are disabled until you reconnect.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request rotation' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Approve rotation' })).toBeDisabled();
  });

  it('a capability denial renders the denied page and no posture data', async () => {
    keysResponse = () => Promise.reject(apiError(403, 'SECURITY.CAPABILITY.DENIED'));
    renderPage();
    expect(await screen.findByText('You do not have access to the security posture')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request rotation' })).not.toBeInTheDocument();
  });

  it('the inventory is never fabricated: with no backend read it is shown as unavailable and unverified', async () => {
    renderPage();
    expect(await screen.findByText(/Secret inventory rows are not available/)).toBeInTheDocument();
  });

  it('inventory rows show owner and last rotated and drop any value field', () => {
    const row = toInventoryRow({
      name: 'BFF_SESSION_KEYS',
      purpose: 'Versioned BFF session custody keys',
      environment: 'production',
      owner: 'Platform owner',
      last_rotated_at: '2026-09-01T00:00:00.000Z',
      fingerprint_prefix: `a1b2c3d4e5f6${CANARY}`,
      value: CANARY,
    });
    expect(row).not.toHaveProperty('value');
    const { container } = render(<SecretInventoryPanel rows={[row]} />);
    expect(screen.getByText('Platform owner')).toBeInTheDocument();
    expect(screen.getByText('2026-09-01')).toBeInTheDocument();
    expect(screen.getByText('a1b2c3d4e5f6')).toBeInTheDocument();
    expect(container.textContent).not.toContain(CANARY);
  });

  it('days to next rotation are computed only where an owner record states a cadence', () => {
    const summaries = summariseKeys([
      ...KEYS,
      version({ purpose: 'TOKEN_SIGNING', key_id: 'tok-1' }),
      version({ purpose: 'CURSOR_SIGNING', key_id: 'cur-1', key_version_age_days: 95 }),
    ]);
    const by = (p: string) => summaries.find((s) => s.purpose === p)?.nextRotation.text;
    expect(by('BFF_SESSION_CUSTODY')).toBe('60 days');
    expect(by('CURSOR_SIGNING')).toBe('Overdue by 5 days');
    expect(by('TOKEN_SIGNING')).toBe('No schedule recorded');
    expect(by('FIELD_ENCRYPTION')).toBe('Not rotated until a re-encryption procedure exists');
  });
});
