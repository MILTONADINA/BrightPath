import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import GovernedRecordsPage from '@/pages/record-screens/GovernedRecordsPage';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';

const api = vi.hoisted(() => ({ request: vi.fn(), school: 'school-a' }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'actor', tenant_id: 'tenant' }, getCurrentOrganizationId: () => api.school }),
}));
vi.mock('@/components/web-session/useStepUp', () => {
  const runWithStepUp = (_: string, send: () => Promise<unknown>) => send();
  return { useStepUp: () => ({ runWithStepUp }) };
});
const records = () => api.request.mock.calls.map(([c]) => c).filter((c) => c.data);
beforeEach(() => {
  api.school = 'school-a';
  api.request.mockReset().mockImplementation(async (call) => {
    if (call.data) throw new Error('lost');
    return { data: { data: [], choices: [{ label: 'Report', value: 'reports' }] } };
  });
});
it.each(['job-retention', 'webhook-retention', 'evidence-holds'])(
  'AC-D %s keeps one intent through a lost response and undo',
  async (slug) => {
    const operation =
      slug === 'evidence-holds' ? 'file.evidence_hold.manage' : `ops.${slug.replace('-', '_')}.manage`;
    const links: string[] = [];
    addBoundScreenNavItems(
      (item) => links.push(item.href),
      (path) => opensRoute(path, NAV_OPERATION_BINDINGS[path], new Set([operation]))
    );
    expect(links).toEqual([`${slug === 'evidence-holds' ? '/records' : '/platform-admin'}/${slug}`]);
    const view = (
      <MemoryRouter initialEntries={links}>
        <GovernedRecordsPage />
      </MemoryRouter>
    );
    render(view);
    const reason = await screen.findByLabelText(/Reason/);
    const change = (node: HTMLElement, value: string) => fireEvent.change(node, { target: { value } });
    if (slug !== 'webhook-retention') {
      fireEvent.mouseDown(screen.getByRole('combobox'));
      fireEvent.click(await screen.findByRole('option', { name: 'Report' }));
    }
    if (slug === 'evidence-holds') change(screen.getByLabelText(/Expires/), '2099-12-31T12:00');
    else screen.getAllByRole('spinbutton').forEach((input) => change(input, '4'));
    for (const text of ['review', 'other', 'review ']) {
      change(reason, text);
      const button = screen.getByRole('button', { name: 'Save draft' });
      fireEvent.click(button);
      fireEvent.click(button);
      await waitFor(() => expect(button).toBeEnabled());
    }
    const calls = records();
    expect(calls).toHaveLength(3);
    expect(calls[0].url).toBe(`/governed/${slug}/draft`);
    expect(calls[0].headers['Idempotency-Key']).toBe(calls[0].data.intent_id);
    expect(calls[1].data.intent_id).not.toBe(calls[0].data.intent_id);
    expect(calls[2].data).toEqual(calls[0].data);
  }
);

it('AC-D ignores a previous school page arriving after a switch', async () => {
  let complete: (data: object) => void = () => {
    throw new Error('No read');
  };
  api.request.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      })
  );
  const view = () => (
    <MemoryRouter initialEntries={['/records/evidence-holds']}>
      <GovernedRecordsPage />
    </MemoryRouter>
  );
  const { rerender } = render(view());
  api.school = 'school-b';
  rerender(view());
  await screen.findByLabelText(/Reason/);
  complete({ data: { data: [{ id: 'old', reason: 'previous school' }], choices: [] } });
  fireEvent.mouseDown(screen.getByRole('combobox'));
  expect(await screen.findByRole('option', { name: 'Report' })).toBeVisible();
  expect(screen.queryByText('previous school')).toBeNull();
});
