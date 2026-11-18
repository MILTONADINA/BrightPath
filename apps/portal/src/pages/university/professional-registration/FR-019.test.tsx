// Spec: features/feature-62-institution-model.md FR-019 (BP-PROFESSIONAL-REGISTRATION-PREPARE-001)
// Screen "Registration preparation (learner/advisor)": checklist item states as
// text, the fixed preparation-only banner, explicit regulator/jurisdiction/route/
// checklist, idempotent mutations through the backend API, stale after
// correction, and loading/empty/error/denied/online-only states.
// Written, not run (owner order 2026-11-10).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock('@/integrations/supabase/client', () => {
  throw new Error('registration preparation must never import supabase');
});
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-a' }),
}));

import ProfessionalRegistrationPage from './ProfessionalRegistrationPage';

const CASE = '11111111-1111-4111-8111-111111111111';
const ITEM_A = '22222222-2222-4222-8222-222222222222';

const readiness = (overrides: Record<string, unknown> = {}) => ({
  label: 'Preparation only - this is not a registration or a licence',
  case_id: CASE,
  case_version_no: 1,
  regulator_ref: 'REG-X',
  jurisdiction_code: 'GH',
  route_ref: 'ROUTE-1',
  checklist_version_ref: 'checklist-v4',
  current_checklist_version_ref: 'checklist-v4',
  stale: false,
  stale_reason: null,
  preparation_ready: false,
  submitted_to_regulator: false,
  items: [
    { checklist_item_id: ITEM_A, item_key: 'degree', label: 'Degree', state: 'verified', requires_verified: true, satisfied: true, binding_id: 'b1' },
    { checklist_item_id: 'i2', item_key: 'placement', label: 'Placement', state: 'pending', requires_verified: true, satisfied: false, binding_id: null },
    { checklist_item_id: 'i3', item_key: 'licence', label: 'Prior licence', state: 'expired', requires_verified: true, satisfied: false, binding_id: null },
    { checklist_item_id: 'i4', item_key: 'conduct', label: 'Conduct', state: 'disputed', requires_verified: true, satisfied: false, binding_id: null },
    { checklist_item_id: 'i5', item_key: 'id', label: 'Identity', state: 'missing', requires_verified: true, satisfied: false, binding_id: null },
  ],
  ...overrides,
});

async function fillCreate(checklist = 'checklist-v4') {
  await userEvent.type(screen.getByLabelText(/Learner student id/), 'student-1');
  await userEvent.type(screen.getByLabelText(/Regulator reference/), 'REG-X');
  await userEvent.type(screen.getByLabelText(/Jurisdiction/), 'GH');
  await userEvent.type(screen.getByLabelText(/Professional route reference/), 'ROUTE-1');
  await userEvent.type(screen.getByLabelText(/^Checklist version/), checklist);
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('FR-019 registration preparation screen', () => {
  it('shows the fixed banner and the empty state with no defaults', () => {
    render(<ProfessionalRegistrationPage />);
    expect(screen.getByText('Preparation only - this is not a registration or a licence')).toBeInTheDocument();
    expect(screen.getByText(/No preparation case is open/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Regulator reference/)).toHaveValue('');
    expect(screen.getByLabelText(/^Checklist version/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Create preparation case' })).toBeDisabled();
  });

  it('creates a case idempotently and shows every item state as text', async () => {
    post.mockResolvedValueOnce({ data: { id: CASE, supersedes_id: null, checklist_version_ref: 'checklist-v4' } });
    get.mockResolvedValueOnce({ data: readiness() });
    render(<ProfessionalRegistrationPage />);
    await fillCreate();
    await userEvent.click(screen.getByRole('button', { name: 'Create preparation case' }));
    for (const text of ['Verified', 'Pending', 'Expired', 'Disputed', 'Missing']) {
      expect(await screen.findByRole('cell', { name: text })).toBeInTheDocument();
    }
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/university/professional-registration/cases');
    expect(body).toMatchObject({ organization_id: 'school-a', regulator_ref: 'REG-X', jurisdiction_code: 'GH', route_ref: 'ROUTE-1' });
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toBeTruthy();
    expect(screen.queryByText(/eligible|registered|licensed/i)).not.toBeInTheDocument();
    expect(screen.getByText('Preparation readiness: not yet complete')).toBeInTheDocument();
  });

  it('refuses to open a case whose effective checklist differs from the selected one', async () => {
    post.mockResolvedValueOnce({ data: { id: CASE, supersedes_id: null, checklist_version_ref: 'checklist-v5' } });
    render(<ProfessionalRegistrationPage />);
    await fillCreate('checklist-v4');
    await userEvent.click(screen.getByRole('button', { name: 'Create preparation case' }));
    expect(await screen.findByText(/The effective checklist is checklist-v5/)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('a correction supersedes the existing binding and readiness shows stale', async () => {
    get.mockResolvedValueOnce({ data: readiness() });
    get.mockResolvedValueOnce({ data: readiness({ stale: true, stale_reason: 'evidence_corrected' }) });
    post.mockResolvedValueOnce({ data: { id: 'b2', supersedes_id: 'b1' } });
    render(<ProfessionalRegistrationPage />);
    await userEvent.type(screen.getByLabelText('Existing case id'), CASE);
    await userEvent.click(screen.getByRole('button', { name: 'Open case' }));
    await screen.findByRole('rowheader', { name: 'Degree' });
    await userEvent.click(screen.getByRole('combobox', { name: /^Checklist item/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Degree/ }));
    await userEvent.click(screen.getByRole('combobox', { name: /^Evidence source/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Institution record/ }));
    await userEvent.type(screen.getByLabelText(/Evidence reference/), 'record-9');
    await userEvent.click(screen.getByRole('button', { name: 'Correct evidence' }));
    expect(await screen.findByText(/Readiness is stale/)).toBeInTheDocument();
    expect(screen.getByText(/Earlier readiness is stale/)).toBeInTheDocument();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/university/professional-registration/cases/${CASE}/evidence`);
    expect(body).toMatchObject({ checklist_item_id: ITEM_A, evidence_source: 'institution_record', supersedes_binding_id: 'b1' });
    expect(body).not.toHaveProperty('verification_state');
    expect(config.headers['Idempotency-Key']).toBeTruthy();
  });

  it('shows the denied state on 403', async () => {
    get.mockRejectedValueOnce({ response: { status: 403, data: { code: 'AUTH.FORBIDDEN' } } });
    render(<ProfessionalRegistrationPage />);
    await userEvent.type(screen.getByLabelText('Existing case id'), CASE);
    await userEvent.click(screen.getByRole('button', { name: 'Open case' }));
    expect(await screen.findByText(/You are not authorized for registration preparation/)).toBeInTheDocument();
  });

  it('shows the error state with retry', async () => {
    get.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    render(<ProfessionalRegistrationPage />);
    await userEvent.type(screen.getByLabelText('Existing case id'), CASE);
    await userEvent.click(screen.getByRole('button', { name: 'Open case' }));
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('is online-only: offline disables every mutation and nothing is queued', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    render(<ProfessionalRegistrationPage />);
    expect(screen.getByText(/You are offline/)).toBeInTheDocument();
    await fillCreate();
    expect(screen.getByRole('button', { name: 'Create preparation case' })).toBeDisabled();
    await waitFor(() => expect(post).not.toHaveBeenCalled());
  });
});
