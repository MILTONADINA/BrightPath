import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import OperatorEvidence from './OperatorEvidence';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), requestStepUp: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => api }));
const tenant = '11111111-1111-4111-8111-111111111111';
const page = (path: string) => render(<MemoryRouter initialEntries={['/platform-admin/' + path]}><OperatorEvidence /></MemoryRouter>);
beforeEach(() => {
  vi.resetAllMocks();
  api.requestStepUp.mockResolvedValue(true);
  api.post.mockResolvedValue({ data: { checked_blocks: 1 } });
  api.get.mockResolvedValue({ data: { items: [{ tenant_id: tenant, cohort_key: 'pilot', profile_key: 'pilot', profile_version: 2, state: 'ACTIVE', status: 'ACTIVE' }], next_cursor: null } });
});

it.each([
  ['/platform-admin/tenant-claims', 'profile.claims.tenant_read'],
  ['/platform-admin/check-claims', 'profile.claims.check'],
  ['/platform-admin/record-budget', 'profile.budget.record'],
  ['/platform-admin/submit-locale', 'profile.locale.evidence_submit'],
  ['/platform-admin/admit-locale', 'profile.locale.admit'],
  ['/platform-admin/draft-inventory', 'ops.signal_inventory.draft'],
  ['/platform-admin/approve-inventory', 'ops.signal_inventory.approve'],
 ])('AC1 menu binds %s only to %s', (route, operation) => {
  const add = vi.fn();
  addBoundScreenNavItems(add, path => NAV_OPERATION_BINDINGS[path] === operation);
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ href: route }));
  add.mockClear();
  addBoundScreenNavItems(add, () => false);
  expect(add).not.toHaveBeenCalled();
});

it('AC1 reads the selected tenant, not the session tenant', async () => {
  api.get.mockResolvedValueOnce({ data: { items: [{ tenant_id: tenant, cohort_key: 'pilot', status: 'ACTIVE' }], next_cursor: null } })
    .mockResolvedValueOnce({ data: { profile: null, cells: [{ dimension: 'country', label: 'Kenya', subject: 'KE', status: 'UNAVAILABLE' }] } });
  page('tenant-claims');
  fireEvent.click(await screen.findByRole('button', { name: /pilot/ }));
  expect(await screen.findByText(/Kenya/)).toBeInTheDocument();
  expect(api.get).toHaveBeenLastCalledWith('/profile/claims/tenants/' + tenant);
});

it('AC1 cancellation sends nothing; check submits the selected profile and exact block after elevation', async () => {
  page('check-claims');
  fireEvent.click(await screen.findByRole('button', { name: /pilot/ }));
  fireEvent.change(screen.getByLabelText(/Public text/), { target: { value: 'Hello' } });
  api.requestStepUp.mockResolvedValueOnce(false);
  const submit = screen.getByRole('button', { name: 'Check claims' });
  fireEvent.click(submit);
  await screen.findByText(/cancelled/i);
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/profile/claims/check', {
    profile_key: 'pilot', blocks: [{ surface: 'marketing', text: 'Hello' }],
  }));
  expect(api.requestStepUp).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
});

it('AC1 records measured conditions and retries an uncertain result with the same intent', async () => {
  api.post.mockRejectedValueOnce(new Error('network'));
  page('record-budget');
  fireEvent.click(await screen.findByRole('button', { name: /pilot/ }));
  const data = {
    model: 'phone', os: 'OS', browser: 'build', ram_mb: 2048, storage_gb: 64,
    name: 'mobile', downlink_kbps: 300, rtt_ms: 40, power_condition: 'battery', storage_condition: 'half',
    percentile: 90, sample_size: 15, value: '2.01', owner: 'ops', evidence_ref: 'measurements',
    window_start: '2026-01-01T10:00', window_end: '2026-01-01T11:00',
  };
  for (const [name, value] of Object.entries(data)) {
    fireEvent.change(document.querySelector(`input[name="${name}"]`)!, { target: { value: String(value) } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Record budget' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Retry unchanged' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
  expect(api.post).toHaveBeenCalledWith('/profile/budgets', {
    profile_key: 'pilot', intent_id: expect.any(String), metric: 'startup', unit: 'milliseconds',
    device: { model: 'phone', os: 'OS', browser: 'build', ram_mb: 2048, storage_gb: 64 },
    network: { name: 'mobile', downlink_kbps: 300, rtt_ms: 40 }, power_condition: 'battery', storage_condition: 'half',
    percentile: 90, sample_size: 15, value: '2.01', owner: 'ops', evidence_ref: 'measurements',
    window_start: new Date(data.window_start).toISOString(), window_end: new Date(data.window_end).toISOString(),
  });
});

it('AC1 explains an unverified roster', async () => {
  api.get.mockRejectedValue({ response: { data: { error: { code: 'OPERATOR_ROSTER_UNVERIFIED' } } } });
  page('tenant-claims');
  expect(await screen.findByText(/no verified operator roster/i)).toBeInTheDocument();
});

it.each([
  ['submit-locale', 'Submit locale', '/profile/locales/sw/evidence-submissions'],
  ['admit-locale', 'Admit locale', '/profile/locales/sw/admission'],
  ['draft-inventory', 'Draft inventory', '/ops/signal-inventory-drafts'],
  ['approve-inventory', 'Approve inventory', '/ops/signal-inventories'],
])('AC3 reviews %s before posting exactly the evidence with a fresh intent', async (path, label, url) => {
  const locale = path.endsWith('locale');
  const checks = { rtl: 'PASS', script_glyph: 'PASS', long_name: 'PASS', text_scale: 'PASS', keyboard: 'PASS', switch_access: 'PASS', screen_reader: 'PASS' };
  const body = locale ? {
    surface: 'web', script: 'Latn', direction: 'ltr', translation_key_version: 'v1', untranslated_critical_keys: [],
    journeys: ['login', 'recovery'].map(journey => ({ journey, checks, evidence_ref: journey })),
    review_kind: 'professional', review_ref: 'review', a11y_ref: 'review', wcag_level: 'WCAG_2_2_AA',
  } : {
    inventory_type: 'OPERATIONS', journey: 'login', signal_name: 'duration', unit: 'seconds', outcome_values: ['failed'],
    fields: [], labels: [], retention_class: 'ops', retention_days: 2, alert_owner: 'ops', runbook_ref: 'book', missing_signal_after_seconds: 120,
  };
  page(path);
  const file = new File([JSON.stringify(locale ? { locale: 'sw', ...body } : body)], 'evidence.json');
  fireEvent.change(screen.getByLabelText(/Evidence file/), { target: { files: [file] } });
  await screen.findByText(locale ? /Latn/ : /duration/);
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: label }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(url, { ...body, intent_id: expect.any(String) }));
  expect(api.requestStepUp.mock.invocationCallOrder[0]).toBeLessThan(api.post.mock.invocationCallOrder[0]);
});

it('J024 shows which claims the server does not support, with the server reason', async () => {
  api.post.mockRejectedValue({ response: { data: { error: {
    code: 'PROFILE.CLAIM.UNSUPPORTED',
    message: 'The text names claims that no evidenced profile cell supports.',
    details: { unsupported: [
      { block_index: 0, term: 'Kenya', dimension: 'country', subject: 'KE' },
      { block_index: 0, term: 'Swahili', dimension: 'language', subject: 'sw' },
    ] },
  } } } });
  page('check-claims');
  fireEvent.click(await screen.findByRole('button', { name: /pilot/ }));
  fireEvent.change(screen.getByLabelText(/Public text/), { target: { value: 'Kenya Swahili' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check claims' }));
  const alert = await screen.findByText(/no evidenced profile cell supports/i);
  expect(alert).toHaveTextContent('Kenya (country)');
  expect(alert).toHaveTextContent('Swahili (language)');
});
