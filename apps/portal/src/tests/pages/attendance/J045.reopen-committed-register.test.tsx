/**
 * J045 / FR-010: a committed register is opened again later. The marking screen
 * reads it from GET /attendance/configured-sessions/:id/commit, every page,
 * and lists each learner's current version for correction.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', async () => ({
  ...(await vi.importActual<typeof import('@/lib/api/backendApi')>('@/lib/api/backendApi')),
  backendApi: { get, post: vi.fn() },
}));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => true,
}));

import { ReopenedRegister } from '@/pages/attendance/configured/ReopenedRegister';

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
    render(<ReopenedRegister sessionId={SESSION} />);
    const versions = await screen.findAllByTestId('committed-mark-version');
    expect(screen.getByText('Learner 1 (88888888)')).toBeInTheDocument();
    expect(screen.getByText('Learner 2 (99999999)')).toBeInTheDocument();
    expect(versions.map((v) => v.textContent)).toEqual([
      expect.stringContaining('version 2'),
      expect.stringContaining('version 1'),
    ]);
    expect(get).toHaveBeenNthCalledWith(2, `/attendance/configured-sessions/${SESSION}/commit`, {
      params: { limit: 100, after: 'next' },
    });
  });

  it('says so when the read is refused and offers no correction', async () => {
    get.mockRejectedValue(new Error('403'));
    render(<ReopenedRegister sessionId={SESSION} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be opened');
    expect(screen.queryByTestId('committed-mark-version')).toBeNull();
  });
});
