// US-45.5 (AC BP-BLUEPRINT-0718-AC-001): mentorship measures only under an
// approved inventory. Portal side of the Gherkin scenario: without an
// inventory the report states "not collected"; under one it states exact
// source completeness; missing observations are never a success figure; a
// kill switch (or withdrawal, applied by the server) removes the projection.
// Plus the screen states: loading, error distinct from empty, denied, offline.
// Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import ProgrammeReport from '../ProgrammeReport';

const INV = '22222222-2222-4222-8222-222222222222';
const KINDS = ['CONNECTION', 'MEETING', 'FEEDBACK', 'OUTCOME'];

function httpError(status: number, code: string) {
  return { isAxiosError: true, response: { status, data: { error: { code, message: 'x' } } } };
}

function reportWith(inventoryId: string | null, collected: string[]) {
  return {
    data: {
      inventoryId,
      generatedAt: '2026-11-12T08:00:00.000Z',
      measures: KINDS.map((kind) =>
        collected.includes(kind)
          ? { kind, status: 'COLLECTED', observed: 4, denominator: 10, missing: 6, completeness: 0.4 }
          : { kind, status: 'NOT_COLLECTED' },
      ),
    },
  };
}

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('US-45.5 measures only under an approved inventory', () => {
  it('Given no current inventory, the report states not collected for every measure', async () => {
    h.get.mockResolvedValue(reportWith(null, []));
    render(<ProgrammeReport />);
    for (const kind of KINDS) {
      const card = await screen.findByTestId(`measure-${kind}`);
      expect(card).toHaveAttribute('data-status', 'NOT_COLLECTED');
      expect(within(card).getByTestId('measure-status')).toHaveTextContent('Not collected');
    }
  });

  it('Under an inventory, a covered measure shows exact completeness; nonresponse stays missing', async () => {
    h.get.mockResolvedValue(reportWith(INV, ['MEETING']));
    render(<ProgrammeReport />);
    const meeting = await screen.findByTestId('measure-MEETING');
    expect(within(meeting).getByTestId('measure-completeness')).toHaveTextContent('4 of 10 (40.0%)');
    expect(within(meeting).getByTestId('measure-missing')).toHaveTextContent(/6 events not observed.*never counted as success/);
    // An uncovered kind under the same inventory is still not collected.
    expect(within(screen.getByTestId('measure-OUTCOME')).getByText('Not collected')).toBeInTheDocument();
    // Terms are not guessed when the report does not carry them.
    expect(screen.getByTestId('inventory-terms-unavailable')).toBeInTheDocument();
  });

  it('After the kill switch, the projection is gone and measures read not collected', async () => {
    const user = userEvent.setup();
    h.get.mockResolvedValueOnce(reportWith(INV, ['CONNECTION'])).mockResolvedValue(reportWith(null, []));
    h.post.mockResolvedValue({ data: { id: INV, kill_switch: true } });
    render(<ProgrammeReport />);
    await user.click(await screen.findByRole('button', { name: /Stop collection \(kill switch\)/ }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Stop collection' }));
    const card = await screen.findByTestId('measure-CONNECTION');
    expect(await within(card).findByText('Not collected')).toBeInTheDocument();
    expect(within(card).queryByTestId('measure-completeness')).toBeNull();
  });

  it('shows a loading state, then an error distinct from an empty report', async () => {
    let reject: (e: unknown) => void = () => {};
    h.get.mockReturnValue(new Promise((_, r) => (reject = r)));
    render(<ProgrammeReport />);
    expect(screen.getByTestId('programme-report-loading')).toBeInTheDocument();
    reject(httpError(500, 'INTERNAL'));
    expect(await screen.findByTestId('programme-report-error')).toBeInTheDocument();
    expect(screen.queryByTestId('programme-report-measures')).toBeNull();
    expect(screen.queryByText('Not collected')).toBeNull();
  });

  it('denies when the capability is absent', async () => {
    h.get.mockRejectedValue(httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED'));
    render(<ProgrammeReport />);
    expect(await screen.findByTestId('programme-report-denied')).toHaveTextContent(/do not have permission/);
    expect(screen.queryByTestId('programme-report-measures')).toBeNull();
  });

  it('denies on the disabled-operation code, by code not status', async () => {
    h.get.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    render(<ProgrammeReport />);
    expect(await screen.findByTestId('mentorship-release-disabled')).toBeInTheDocument();
  });

  it('offline: connected-only notice, no request, nothing shown from memory', async () => {
    h.online.value = false;
    render(<ProgrammeReport />);
    expect(screen.getByTestId('mentorship-offline')).toBeInTheDocument();
    expect(h.get).not.toHaveBeenCalled();
    expect(screen.queryByTestId('programme-report-measures')).toBeNull();
  });
});
