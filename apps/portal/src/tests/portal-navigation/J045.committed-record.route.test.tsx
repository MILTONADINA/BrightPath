/**
 * J045: the committed register reads under exactly the capabilities the backend route
 * accepts, read from the route's own decorator.
 */
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommittedRegister } from '@/pages/attendance/configured/CommittedRegister';
import { routeCapabilities } from './screen-operations.mjs';

const state = vi.hoisted(() => ({ admitted: new Set<string>(), reads: vi.fn() }));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: state.admitted, fetchedAtMs: 0 }),
}));
vi.mock('@/lib/api/attendance-configured-register', () => ({ getCommittedRegister: state.reads }));

const accepted = routeCapabilities(resolve(process.cwd(), '../..'))('AttendanceCommitReadController_committed') ?? [];

beforeEach(() => {
  state.reads.mockReset();
  state.reads.mockReturnValue(new Promise(() => undefined));
});

describe('J045 committed record capabilities', () => {
  it('is compared with a route that accepts the two capabilities', () => {
    expect([...accepted].sort()).toEqual(['BP-ATTENDANCE-CORRECT-001', 'BP-ATTENDANCE-PROJECTION-001']);
  });

  it.each(accepted)('reads under %s, as the backend route decorator accepts it', (capability) => {
    state.admitted = new Set([capability]);
    render(<CommittedRegister sessionId="11111111-1111-4111-8111-111111111111" />);
    expect(state.reads).toHaveBeenCalled();
  });

  it('makes no read under a capability the route does not accept', () => {
    state.admitted = new Set(['BP-ATTENDANCE-SESSION-001']);
    render(<CommittedRegister sessionId="11111111-1111-4111-8111-111111111111" />);
    expect(state.reads).not.toHaveBeenCalled();
  });
});
