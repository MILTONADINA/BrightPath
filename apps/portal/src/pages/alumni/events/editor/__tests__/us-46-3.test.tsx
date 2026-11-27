// US-46.3: capacity, windows and fees follow versioned policy
// (AC BP-BLUEPRINT-0702-AC-001). Written for the integrator; not run here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { AlumniEventEditor } from '../AlumniEventEditor';
import {
  FEE_REF,
  ORG_ID,
  POLICY_ID,
  POLICY_VERSION_ID,
  apiError,
  callOf,
  clickButton,
  eventView,
  fillBasics,
  fillInterval,
  renderWithClient,
  typeInto,
  versionRow,
} from './alumniEventEditorTestKit';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: '11111111-1111-4111-8111-111111111111' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

const policyView = {
  policy_version_id: POLICY_VERSION_ID,
  policy_id: POLICY_ID,
  version: 1,
  organization_id: ORG_ID,
  capacity: 120,
  window_start: '2026-11-20T05:00:00.000Z',
  window_end: '2026-12-10T14:00:00.000Z',
  waitlist_enabled: false,
  hold_minutes: 0,
};

function fillPolicy() {
  clickButton('New policy');
  typeInto(/^Capacity/, '120');
  typeInto(/^Opens on/, '2026-11-20');
  typeInto(/^Opens at/, '08:00');
  typeInto(/^Closes on/, '2026-12-10');
  typeInto(/^Closes at/, '17:00');
}

beforeEach(() => {
  api.get.mockImplementation(async () => ({ data: eventView(versionRow({ timezone: 'Africa/Nairobi' })) }));
});
afterEach(() => vi.clearAllMocks());

describe('US-46.3 versioned policy and separate fee obligation', () => {
  it('US-46.3 offers no capacity, window or payment control on the event itself', () => {
    renderWithClient(<AlumniEventEditor />);
    expect(screen.queryByLabelText(/^Capacity/)).toBeNull();
    expect(screen.queryByLabelText(/^Opens on/)).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /paid|free/i })).toBeNull();
    expect(screen.queryByLabelText(/amount/i)).toBeNull();
    expect(screen.getByLabelText(/^Fee obligation reference/)).toBeInTheDocument();
  });

  it('US-46.3 creates a policy from school values: exact window instants, no hold, then links its version', async () => {
    api.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url === '/alumni/registration-policies') return { data: policyView };
      return { data: eventView(versionRow({ timezone: 'Africa/Nairobi', policy_version_id: String(body.policy_version_id) })) };
    });
    renderWithClient(<AlumniEventEditor />);
    fillPolicy();
    expect(screen.getByText(/Held places: not available yet/)).toBeInTheDocument();
    clickButton('Create policy');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const { url, body, key } = callOf(api.post);
    expect(url).toBe('/alumni/registration-policies');
    expect(body).toEqual({
      organization_id: ORG_ID,
      capacity: 120,
      window_start: '2026-11-20T05:00:00.000Z',
      window_end: '2026-12-10T14:00:00.000Z',
      waitlist_enabled: false,
      hold_minutes: 0,
      intent_id: key,
    });
    expect(await screen.findByText(/Version 1: 120 places/)).toBeInTheDocument();
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    clickButton('Save draft');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(callOf(api.post, 1).body).toMatchObject({ policy_version_id: POLICY_VERSION_ID });
    expect(callOf(api.post, 1).body).not.toHaveProperty('capacity');
    expect(callOf(api.post, 1).body).not.toHaveProperty('registration_window');
  });

  it('US-46.3 a stale policy version (409) names both versions and saves nothing', async () => {
    api.post
      .mockResolvedValueOnce({ data: policyView })
      .mockRejectedValueOnce(apiError(409, 'ALUMNI.EVENT.POLICY_VERSION_STALE', { expected_version: 1, current_version: 2 }));
    renderWithClient(<AlumniEventEditor />);
    fillPolicy();
    clickButton('Create policy');
    await screen.findByText(/Version 1: 120 places/);
    clickButton('New version of selected policy');
    typeInto(/^Capacity/, '150');
    clickButton('Save new policy version');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(callOf(api.post, 1).url).toBe(`/alumni/registration-policies/${POLICY_ID}/versions`);
    expect(callOf(api.post, 1).body).toMatchObject({ expected_version: 1, capacity: 150, hold_minutes: 0 });
    expect(await screen.findByText(/You edited version 1; the server has version 2/)).toBeInTheDocument();
  });

  it('US-46.3 links a fee by obligation reference only and explains an unresolved one', async () => {
    api.post.mockRejectedValue(apiError(422, 'ALUMNI.EVENT.FEE_OBLIGATION_UNRESOLVED'));
    renderWithClient(<AlumniEventEditor />);
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    fireEvent.change(screen.getByLabelText(/^Fee obligation reference/), { target: { value: FEE_REF } });
    clickButton('Save draft');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const { body } = callOf(api.post);
    expect(body.fee_obligation_ref).toBe(FEE_REF);
    for (const key of ['paid', 'is_paid', 'payment_status', 'amount']) expect(body).not.toHaveProperty(key);
    expect(await screen.findByTestId('editor-refused')).toHaveTextContent(
      'That fee obligation was not found in the finance ledger for this school.',
    );
  });
});
