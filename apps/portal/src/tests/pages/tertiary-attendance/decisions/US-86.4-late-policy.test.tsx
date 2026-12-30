/**
 * US-86.4 (BP-BLUEPRINT-0533-AC-001): late semantics come only from the
 * approved session policy. No fifteen-minute default, no late conversion.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import type { TertiaryLatePolicy } from '@/lib/api/tertiary-attendance-decisions-api';
import {
  LatePolicyPanel,
  LatePolicyView,
  NO_LATE_POLICY_TEXT,
} from '@/pages/tertiary-attendance/decisions/LatePolicyPanel';
import { EMPTY_LATE_DRAFT, validateLateDraft } from '@/pages/tertiary-attendance/decisions/LatePolicyPanel.helpers';
import { NOT_ENABLED_TEXT } from '@/pages/tertiary-attendance/decisions/TertiaryPanelStates';

const P = '99999999-9999-4999-8999-999999999999';
const context = { learnerId: '', cohortId: '', examRef: '', examVersion: null, ruleId: '', sessionPolicyId: P };

const absent: TertiaryLatePolicy = {
  session_policy_id: P,
  version_no: 0,
  late_semantics_active: false,
  grace_interval_minutes: null,
  late_state_meaning: null,
  aggregate_consequence: null,
  supersedes_id: null,
};

const active: TertiaryLatePolicy = {
  ...absent,
  version_no: 2,
  late_semantics_active: true,
  grace_interval_minutes: 7,
  late_state_meaning: 'Arrived after the grace interval',
  aggregate_consequence: null,
};

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('US-86.4 late policy', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
  });

  it('shows "No late policy" when no policy version defines late semantics', () => {
    render(<LatePolicyView policy={absent} />);
    expect(screen.getByTestId('no-late-policy')).toHaveTextContent(NO_LATE_POLICY_TEXT);
  });

  it('shows "No late policy" after the policy was removed (version exists, inactive)', () => {
    render(<LatePolicyView policy={{ ...absent, version_no: 3 }} />);
    expect(screen.getByTestId('no-late-policy')).toBeInTheDocument();
  });

  it('pre-fills no grace value anywhere and shows no fifteen-minute or three-lates default', async () => {
    api.get.mockResolvedValue({ data: absent });
    const { container } = render(wrap(<LatePolicyPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('no-late-policy')).toBeInTheDocument());
    expect(EMPTY_LATE_DRAFT.grace).toBe('');
    expect(screen.getByTestId('late-grace-input')).toHaveValue('');
    expect(container.textContent).not.toMatch(/\b15\b|fifteen|three lates|3 lates/i);
  });

  it('does not pre-fill the form from the current policy either', async () => {
    api.get.mockResolvedValue({ data: active });
    render(wrap(<LatePolicyPanel context={context} />));
    await waitFor(() => expect(screen.getByText('v2')).toBeInTheDocument());
    expect(screen.getByTestId('late-grace-input')).toHaveValue('');
  });

  it('requires the institution to supply grace and meaning before saving', () => {
    const errors = validateLateDraft(EMPTY_LATE_DRAFT);
    expect(errors.grace).toBeTruthy();
    expect(errors.meaning).toBeTruthy();
    expect(validateLateDraft({ grace: '0', meaning: 'Late', consequence: '' })).toEqual({});
  });

  it('saves a new version idempotently against the current base version', async () => {
    api.get.mockResolvedValue({ data: active });
    api.put.mockResolvedValue({ data: { ...active, version_no: 3, grace_interval_minutes: 5 } });
    render(wrap(<LatePolicyPanel context={context} />));
    await waitFor(() => expect(screen.getByText('v2')).toBeInTheDocument());
    fireEvent.change(screen.getByTestId('late-grace-input'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/Meaning of late/), { target: { value: 'After 5 minutes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save policy version' }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const [url, body, config] = api.put.mock.calls[0];
    expect(url).toBe(`/tertiary/attendance/policies/${P}/late`);
    expect(body).toMatchObject({ base_version: 2, remove: false, grace_interval_minutes: 5 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('removes every late semantic with remove: true', async () => {
    api.get.mockResolvedValue({ data: active });
    api.put.mockResolvedValue({ data: { ...absent, version_no: 3 } });
    render(wrap(<LatePolicyPanel context={context} />));
    await waitFor(() => expect(screen.getByText('v2')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Remove late semantics' }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0][1]).toMatchObject({ base_version: 2, remove: true });
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('grace_interval_minutes');
    await waitFor(() => expect(screen.getByTestId('no-late-policy')).toBeInTheDocument());
  });

  it('shows the not-enabled state for a disabled operation', async () => {
    api.get.mockRejectedValue({ response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } } });
    render(wrap(<LatePolicyPanel context={context} />));
    await waitFor(() => expect(screen.getByTestId('panel-disabled')).toHaveTextContent(NOT_ENABLED_TEXT));
  });
});
