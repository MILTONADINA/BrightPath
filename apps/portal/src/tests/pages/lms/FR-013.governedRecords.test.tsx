/** Feature 67 FR-013: the governed records screen over a stand-in server. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GovernedRecordsPage from '@/pages/lms/governed/GovernedRecordsPage';
import { opensRoute, NAV_ALSO_ADMITS } from '@/components/navigation/capability-projection/navOperationBindings';

const request = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: (config: unknown) => request(config) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

interface Sent {
  method: string;
  url: string;
  data?: Record<string, unknown>;
}

const draftRow = {
  id: 'draft-1',
  chainId: 'post-1',
  version: 1,
  stage: 'draft',
  action: 'place',
  reason: 'Review',
  createdAt: '2027-01-01T00:00:00Z',
  inForce: false,
  publishable: true,
  subjects: ['Science forum · A learner'],
};
let rows: unknown[] = [];
let failures = 0;
const writes: Sent[] = [];

beforeEach(() => {
  rows = [];
  failures = 0;
  writes.length = 0;
  request.mockImplementation((config: Sent) => {
    if (config.method.toUpperCase() === 'POST') {
      writes.push(config);
      if (failures-- > 0) return Promise.reject(new Error('lost'));
      return Promise.resolve({ data: draftRow });
    }
    return Promise.resolve({
      data: config.url.endsWith('/contributions')
        ? { items: [{ id: 'post-1', label: 'Science forum · A learner' }], nextAfter: null }
        : { items: rows, nextAfter: null },
    });
  });
});
afterEach(cleanup);

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GovernedRecordsPage />
    </QueryClientProvider>
  );

describe('governed records screen', () => {
  it('drafts a hold from picked values and keeps one intent through a lost answer and an undone edit', async () => {
    const user = userEvent.setup();
    failures = 2;
    show();
    await screen.findByText(/No records yet/);
    await user.click(screen.getByRole('combobox', { name: 'Post' }));
    await user.click(await screen.findByRole('option', { name: /Science forum/ }));
    const reason = screen.getByRole('textbox', { name: 'Reason' });
    const save = screen.getByRole('button', { name: 'Save draft' });
    await user.type(reason, 'Review');
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(1));
    await user.type(reason, ' ');
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(2));
    await user.type(reason, 'x');
    await user.clear(reason);
    await user.type(reason, 'Review');
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(3));
    expect(new Set(writes.map((w) => w.data?.intentId)).size).toBe(1);
    expect(writes[0].data).toMatchObject({
      schoolId: 'school-1',
      action: 'place',
      baseVersion: 0,
      contributionId: 'post-1',
    });
    expect(writes[0].url).toBe('/lms/governed/discussion-holds/drafts');
  });

  it('gives other content its own intent', async () => {
    const user = userEvent.setup();
    failures = 2;
    show();
    await screen.findByText(/No records yet/);
    await user.click(screen.getByRole('combobox', { name: 'Post' }));
    await user.click(await screen.findByRole('option', { name: /Science forum/ }));
    const reason = screen.getByRole('textbox', { name: 'Reason' });
    const save = screen.getByRole('button', { name: 'Save draft' });
    await user.type(reason, 'Review');
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(1));
    await user.type(reason, ' again');
    await user.click(save);
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1].data?.intentId).not.toBe(writes[0].data?.intentId);
  });

  it('publishes the version that is shown', async () => {
    const user = userEvent.setup();
    rows = [draftRow];
    show();
    const table = await screen.findByRole('table');
    await user.click(within(table).getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].url).toBe('/lms/governed/discussion-holds/drafts/draft-1/publication');
    expect(writes[0].data).toMatchObject({ schoolId: 'school-1', version: 1 });
  });

  it.each(NAV_ALSO_ADMITS['/lms/governed-records'] as string[])('opens from the menu for %s alone', (held) => {
    expect(opensRoute('/lms/governed-records', 'lms.discussion.hold.draft', new Set([held]))).toBe(true);
  });
});
