import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { emittable } from '@/tests/support/capability-stand-in';
import DutyRulesPage from './DutyRulesPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), school: 'school-a' }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'operator' }, getCurrentOrganizationId: () => api.school }) }));
vi.mock('@/components/unsaved-input/useUnsavedDraft', () => ({ useUnsavedDraft: () => vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable([
    'access.duty_rules.platform.draft_list', 'access.duty_rules.school.draft_list', 'access.duty_conflicts.draft',
  ]) }),
}));
const row = { id: 'one', drafted_by: 'other', reason: 'Newest', drafted_at: '2026-01-01', pairs: [], base_version: 0 };
const duties = [
  { id: 'payroll.prepare', label: 'Prepare payroll runs', group: 'Payroll' },
  { id: 'payroll.approve', label: 'Approve payroll runs', group: 'Payroll' },
];
const page = { data: { duties, current_version: 0, items: [row, { ...row, id: 'two', reason: 'Older draft' }], next_cursor: 'two' } };
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

it('AC3 shows a retired duty by name only in history', async () => {
  const retired = { id: 'privacy.case.read', label: 'Historical case duty', group: 'Privacy' };
  api.get.mockResolvedValue({ data: { ...page.data, historical_duties: [retired], items: [{ ...row,
    pairs: [{ operation_a: retired.id, operation_b: duties[0].id }],
  }] } });
  render(<MemoryRouter initialEntries={['/admin/duty-rules']}><DutyRulesPage /></MemoryRouter>);
  await screen.findByText(/Historical case duty/);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'First duty' }));
  await screen.findByRole('option', { name: duties[0].label });
  expect(screen.queryByRole('option', { name: retired.label })).toBeNull();
});

it('AC1 newest only, AC-D double press and real step-up broker retry exactly once', async () => {
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  const handler = vi.fn().mockResolvedValue(true);
  const remove = registerStepUpHandler(handler);
  try {
    api.get.mockResolvedValue(page);
    api.post.mockRejectedValueOnce({ code: 'AUTH.ELEVATION.REQUIRED' }).mockResolvedValue({});
    render(<MemoryRouter initialEntries={['/platform-admin/duty-rules']}><DutyRulesPage /></MemoryRouter>);
    const approve = await screen.findByRole('button', { name: 'Approve' });
    fireEvent.click(approve);
    fireEvent.click(approve);
    await screen.findByText('Saved.');
    expect(handler).toHaveBeenCalledWith('PLATFORM_ROLE_GRANT', undefined);
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
    expect(api.post.mock.calls[0][0]).toBe('/access/duty-rules/platform/drafts/one/approvals');
  } finally { remove(); }
});

it('AC-D a late older page cannot replace the new school', async () => {
  let finish: (value: typeof page) => void = () => { throw new Error('not requested'); };
  api.get.mockResolvedValueOnce(page).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ data: { duties, current_version: 0, items: [], next_cursor: null } });
  const view = () => <MemoryRouter initialEntries={['/admin/duty-rules']}><DutyRulesPage /></MemoryRouter>;
  const { rerender } = render(view());
  fireEvent.click(await screen.findByRole('button', { name: 'Older' }));
  api.school = 'school-b';
  rerender(view());
  await screen.findByText('No drafts yet.');
  finish(page);
  await waitFor(() => expect(screen.queryByText(/Older draft/)).toBeNull());
  expect(api.get.mock.calls[2][1].params).toMatchObject({ organization_id: 'school-b', cursor: undefined });
});

it('AC2 a school drafter picks two named duties; the school step-up sends the same draft once more', async () => {
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  const handler = vi.fn().mockResolvedValue(true);
  const remove = registerStepUpHandler(handler);
  try {
    api.school = 'school-a';
    api.get.mockResolvedValue({ data: { duties, current_version: 0, items: [], next_cursor: null } });
    api.post.mockRejectedValueOnce({ code: 'AUTH.ELEVATION.REQUIRED' }).mockResolvedValue({});
    render(<MemoryRouter initialEntries={['/admin/duty-rules']}><DutyRulesPage /></MemoryRouter>);
    for (const [field, name] of [['First duty', 'Prepare payroll runs'], ['Second duty', 'Approve payroll runs']]) {
      fireEvent.mouseDown(await screen.findByRole('combobox', { name: field }));
      fireEvent.click(await screen.findByRole('option', { name }));
    }
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), { target: { value: 'Separate duties' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await screen.findByText('Saved.');
    expect(handler.mock.calls).toEqual([['SCHOOL_DUTY', undefined]]);
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
    expect(api.post.mock.calls[0].slice(0, 2)).toEqual(['/access/duty-rules/school/drafts', expect.objectContaining({
      organization_id: 'school-a', pairs: [{ operation_a: 'payroll.approve', operation_b: 'payroll.prepare' }],
    })]);
  } finally { remove(); }
});
