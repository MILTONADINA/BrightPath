import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EntitlementOperationMaps from '@/pages/platform/EntitlementOperationMaps';

const api = vi.hoisted(() => ({
  listMaps: vi.fn(), listMapChoices: vi.fn(), readMap: vi.fn(),
  draftMap: vi.fn(), publishMap: vi.fn(),
}));
vi.mock('@/lib/api/entitlement-maps', () => ({ ...api, mapError: () => 'Could not load. Try again.' }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'op-2' } }) }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, run: () => unknown) => run() }),
}));

const summary = {
  map_version: 3, state: 'draft', reason: 'Paid reports', entry_count: 1,
  drafted_by: 'op-1', drafted_at: '2026-12-01T00:00:00Z', approved_by: null, approved_at: null,
};
const detail = {
  ...summary,
  entries: [{ entitlement_key: 'maps.reports', operation_id: 'report.card.read' }],
};
const page = (items: object[]) => ({ operator_id: 'op-2', items, next_cursor: null });

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/platform-admin/entitlement-maps']}>
        <Routes>
          <Route path="/platform-admin/entitlement-maps" element={<EntitlementOperationMaps />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('J135 operation maps screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listMaps.mockResolvedValue(page([summary]));
    api.listMapChoices.mockImplementation((kind: string) =>
      Promise.resolve(
        kind === 'feature'
          ? [{ value: 'maps.reports', name: 'Reports' }]
          : [{ value: 'report.card.read', name: 'read report cards' }],
      ),
    );
    api.readMap.mockResolvedValue(detail);
    api.draftMap.mockResolvedValue(detail);
    api.publishMap.mockResolvedValue({ ...detail, state: 'approved', approved_by: 'op-2' });
  });

  it('drafts entries picked from the two lists, with no typed identifier', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('combobox', { name: /Feature/ }));
    await user.click(await screen.findByRole('option', { name: /Reports/ }));
    await user.click(screen.getByRole('combobox', { name: /Operations/ }));
    await user.click(await screen.findByRole('option', { name: /read report cards/ }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Add to draft' }));
    await user.type(screen.getByRole('textbox', { name: /Reason/ }), 'Paid reports');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(api.draftMap).toHaveBeenCalledWith(
      { reason: 'Paid reports', entries: [{ entitlement_key: 'maps.reports', operation_id: 'report.card.read' }] },
      expect.any(String),
    );
  });

  it('shows another operator’s entries before offering to publish them', async () => {
    const user = userEvent.setup();
    show();
    const card = await screen.findByRole('article', { name: 'Version 3' });
    expect(within(card).queryByRole('button', { name: 'Publish' })).toBeNull();
    await user.click(within(card).getByRole('button', { name: 'Show entries' }));
    expect(await within(card).findByText('maps.reports → report.card.read')).toBeTruthy();
    await user.click(within(card).getByRole('button', { name: 'Publish' }));
    expect(api.publishMap).toHaveBeenCalledWith(3, expect.any(String));
  });

  it('never offers the drafter their own version to publish', async () => {
    api.listMaps.mockResolvedValue(page([{ ...summary, drafted_by: 'op-2' }]));
    const user = userEvent.setup();
    show();
    const card = await screen.findByRole('article', { name: 'Version 3' });
    await user.click(within(card).getByRole('button', { name: 'Show entries' }));
    expect(await within(card).findByText('A different operator must publish your draft.')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('a failed list is not shown as empty', async () => {
    api.listMaps.mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText('Could not load. Try again.')).toBeTruthy();
    expect(screen.queryByText('No map versions yet.')).toBeNull();
  });
});
