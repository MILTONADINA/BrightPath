import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LmsGovernancePage from './LmsGovernancePage';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
const api = vi.hoisted(() => ({
  call: vi.fn(),
  school: 'one',
}));
vi.mock('./recordApi', () => ({ callOperation: api.call }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: api.school, personId: 'holder' }),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant' } }) }));
it('AC-D binds one send and retry to trimmed content, isolates acting school', async () => {
  const sends: string[] = [];
  api.call.mockImplementation(async (key: string, options: { headers: Record<string, string> }) => {
    if (key.endsWith('_publish')) {
      sends.push(options.headers['Idempotency-Key']);
      throw new Error('lost');
    }
    return { items: key.endsWith('_sources') ? [{ id: 'source', version: 1, label: 'Materials' }] : [] };
  });
  const page = render(<LmsGovernancePage />);
  const draft = async (reason: string) => {
    fireEvent.click(await screen.findByLabelText('Materials'));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: reason } });
    const button = screen.getByRole('button', { name: 'Save draft' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
  };
  await draft('review');
  await draft('other');
  await draft(' review ');
  expect(sends).toHaveLength(3);
  expect(sends[0]).toBe(sends[2]);
  expect(sends[1]).not.toBe(sends[0]);
  api.school = 'two';
  page.rerender(<LmsGovernancePage />);
  await draft('review');
  expect(sends[3]).not.toBe(sends[0]);
});

it.each([
  ['lms_capability_profile', 'Capability profile'],
  ['lms_external_resource_registry', 'External resources'],
  ['lms_transfer_limits', 'Transfer limits'],
])('AC1 %s opens by grant, selects evidence and acts on the newest version', async (family, label) => {
  const route = '/records/lms-governance';
  expect(opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([`lms.governance.${family}.manage`]))).toBe(true);
  const actions: string[] = [];
  const states = ['draft', 'published', 'withdrawn'];
  api.call.mockImplementation(async (key: string, options) => {
    if (options.path.family !== family) throw { response: { status: 403 } };
    if (key.endsWith('_sources')) return { items: [{ id: 'source', version: 7, label: 'Evidence' }] };
    if (key.endsWith('_publish')) {
      expect(options.data).toMatchObject({ sourceId: 'source', sourceVersion: 7, baseVersion: actions.length,
        schoolId: api.school, reason: 'Checked', intentId: options.headers['Idempotency-Key'] });
      actions.push(options.data.action);
      return {};
    }
    return { items: actions.map((_, i) => ({ version: i + 1, sourceId: 'source', sourceVersion: 7,
      label: 'Evidence', state: states[i], ownDraft: false, recordedAt: '2026-01-01', reason: 'Checked' })).reverse() };
  });
  render(<LmsGovernancePage />);
  fireEvent.click(await screen.findByLabelText('Evidence'));
  expect(screen.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
  for (const name of ['Save draft', 'Publish latest draft', 'Withdraw publication']) {
    const button = await screen.findByRole('button', { name });
    fireEvent.change(screen.getByLabelText('Reason'), {target: {value: 'Checked'}});
    fireEvent.click(button);
  }
  expect(await screen.findByText(/3 · Withdrawn/)).toBeInTheDocument();
  expect(actions).toEqual(['draft', 'publish', 'withdraw']);
});

it('AC-D does not offer a stale draft again after a conflict', async () => {
  api.call.mockImplementation(async (key: string) => {
    if (key.endsWith('_publish')) throw { response: { status: 409 } };
    if (key.endsWith('_sources')) return { items: [] };
    return { items: [{ version: 2, state: 'draft', label: 'A', sourceId: 'a', sourceVersion: 1,
      recordedAt: '2026-01-01', reason: 'Review', ownDraft: false }] };
  });
  render(<LmsGovernancePage />);
  const name = 'Publish latest draft';
  const publish = await screen.findByRole('button', { name });
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Checked' } });
  fireEvent.click(publish);
  await screen.findByText(/This action is unavailable/);
  expect(screen.queryByRole('button', { name })).toBeNull();
});
