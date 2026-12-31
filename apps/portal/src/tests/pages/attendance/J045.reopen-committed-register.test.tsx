/**
 * J045 / FR-010: a committed register is opened again later. The marking screen
 * reads it from GET /attendance/configured-sessions/:id/commit, page by page,
 * and lists each learner's current version for correction.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api/backendApi')>('@/lib/api/backendApi')),
  backendApi: { get, post: vi.fn() },
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
const admitted = vi.hoisted(() => new Set(['BP-ATTENDANCE-CORRECT-001']));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => true,
  useCapabilityProjection: () => ({ status: 'ready', admitted, fetchedAtMs: Date.now() }),
}));

import { CommittedRegister } from '@/pages/attendance/configured/CommittedRegister';

const SESSION = '77777777-7777-4777-8777-000000000001';
const COMMIT = '55555555-5555-4555-8555-555555555555';
const mark = (learner: string, status: string, version: number) => ({
  learner_id: learner,
  committed_status: 'PRESENT',
  current_status: status,
  version_no: version,
});
const page = (data: unknown[], nextCursor: string | null) => ({
  data: {
    commit_id: COMMIT,
    committed_at: '2026-12-22T08:00:00.000Z',
    entry_count: 2,
    marks: { data, meta: { hasMore: nextCursor !== null, nextCursor } },
  },
});

describe('reopened committed register', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('lists every page at the current version', async () => {
    get
      .mockResolvedValueOnce(
        page([mark('88888888-8888-4888-8888-888888888888', 'ABSENT', 2)], 'next')
      )
      .mockResolvedValueOnce(
        page([mark('99999999-9999-4999-8999-999999999999', 'PRESENT', 1)], null)
      );
    render(<CommittedRegister sessionId={SESSION} />);
    const first = await screen.findAllByTestId('committed-mark-version');
    expect(first.map((v) => v.textContent)).toEqual([expect.stringContaining('version 2')]);
    expect(screen.getByText('Learner (88888888)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next committed marks' }));
    expect(await screen.findByText(/version 1$/)).toBeInTheDocument();
    expect(screen.getByText('Learner (99999999)')).toBeInTheDocument();
    expect(get).toHaveBeenNthCalledWith(2, `/attendance/configured-sessions/${SESSION}/commit`, {
      params: { limit: 50, include_history: true, after: 'next' },
    });
  });

  it('says so when the read is refused and offers no correction', async () => {
    get.mockRejectedValue(new Error('403'));
    render(<CommittedRegister sessionId={SESSION} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByTestId('committed-mark-version')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });
});
