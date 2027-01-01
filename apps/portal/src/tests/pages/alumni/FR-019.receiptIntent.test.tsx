import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EnterReceiptPage from '@/pages/alumni/outcomes-receipts/EnterReceiptPage';
import * as api from '@/lib/api/alumni-evidence-receipts';

const state = vi.hoisted(() => ({ school: 'school-a', person: 'person-a' }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: state.person }, getCurrentOrganizationId: () => state.school }),
}));
vi.mock('@/lib/api/alumni-evidence-receipts');

function page() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <EnterReceiptPage />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { rerender: () => view.rerender(tree()) };
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('FR-019 receipt form keeps one intent per content and school', () => {
  beforeEach(() => {
    state.school = 'school-a';
    vi.mocked(api.fetchMeasures).mockImplementation(
      async (school) =>
        ({
          data: [
            { id: `${school}-one`, name: `${school} one` },
            { id: `${school}-two`, name: `${school} two` },
          ],
          next_cursor: null,
        }) as never
    );
    vi.mocked(api.fetchReceipts).mockResolvedValue({ data: [], next_cursor: null } as never);
    vi.mocked(api.enterReceipt).mockReset().mockRejectedValue(new Error('answer lost'));
  });

  it('reuses the id after a lost answer and an undone edit, and changes it for new content', async () => {
    const user = userEvent.setup();
    page();
    const enter = () =>
      user.click(screen.getByRole('button', { name: 'Enter from school records' }));
    await choose(user, 'Governing measure', 'school-a one');
    await enter();
    await enter();
    await choose(user, 'Governing measure', 'school-a two');
    await enter();
    await choose(user, 'Governing measure', 'school-a one');
    await enter();
    const ids = vi.mocked(api.enterReceipt).mock.calls.map((call) => call[1]);
    expect(ids).toHaveLength(4);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
    expect(ids[3]).toBe(ids[0]);
  });

  it('does not send one person the intent of another', async () => {
    const user = userEvent.setup();
    const view = page();
    const enter = () =>
      user.click(screen.getByRole('button', { name: 'Enter from school records' }));
    await choose(user, 'Governing measure', 'school-a two');
    await enter();
    state.person = 'person-b';
    view.rerender();
    await enter();
    const ids = vi.mocked(api.enterReceipt).mock.calls.map((call) => call[1]);
    expect(ids[1]).not.toBe(ids[0]);
    state.person = 'person-a';
  });

  it('shows only the selected school after a switch', async () => {
    const user = userEvent.setup();
    const view = page();
    await choose(user, 'Governing measure', 'school-a one');
    state.school = 'school-b';
    view.rerender();
    await user.click(await screen.findByRole('combobox', { name: 'Governing measure' }));
    expect(await screen.findByRole('option', { name: 'school-b one' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'school-a one' })).not.toBeInTheDocument();
  });
});
