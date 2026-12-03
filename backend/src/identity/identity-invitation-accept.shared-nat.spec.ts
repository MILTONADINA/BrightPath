// G3.5 / SECURITY_SPEC 1.2: the invitation acceptance route (POST identity/invitations/accept)
// under the real AppThrottlerGuard and the real module tier list. An authenticated invitee is
// metered per verified subject, so invitees behind one school address do not share a budget.
// An unauthenticated caller is metered per normalised address (IPv6 at its /64), so host-bit
// rotation inside one /64 cannot evade the generic bound.
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import { verifyRequestBearer } from '../auth/supabase-token-verification.helper';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { IdentityInvitationsController } from './identity-invitations.controller';

jest.mock('../auth/supabase-token-verification.helper', () => ({
  ...jest.requireActual('../auth/supabase-token-verification.helper'),
  verifyRequestBearer: jest.fn(),
}));

const SCHOOL_IP = '198.51.100.40';
const ROUTE = '/api/v1/identity/invitations/accept';

/** The verified subject for each request object; absent means no bearer. */
const subjectByRequest = new WeakMap<object, string>();

type Record_ = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

/** One shared counter per key: stands in for the durable Postgres store. */
class CountingStorage implements ThrottlerStorage {
  readonly hits = new Map<string, number>();
  increment(key: string, ttl: number, limit: number): Promise<Record_> {
    const totalHits = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, totalHits);
    const isBlocked = totalHits > limit;
    const seconds = Math.ceil(ttl / 1000);
    return Promise.resolve({
      totalHits,
      timeToExpire: seconds,
      isBlocked,
      timeToBlockExpire: isBlocked ? seconds : 0,
    });
  }
}

function acceptRequest(ip: string, sub?: string) {
  const req = {
    method: 'POST',
    path: ROUTE,
    ip,
    socket: { remoteAddress: ip },
    headers: sub ? { authorization: `Bearer ${sub}` } : {},
  };
  if (sub) subjectByRequest.set(req, sub);
  return req;
}

function contextFor(req: object): ExecutionContextHost {
  const res = { set: jest.fn(), header: jest.fn() };
  return new ExecutionContextHost(
    [req, res],
    IdentityInvitationsController,
    IdentityInvitationsController.prototype.accept,
  );
}

function setup(): AppThrottlerGuard {
  jest.mocked(verifyRequestBearer).mockImplementation((request) => {
    const sub = subjectByRequest.get(request);
    return Promise.resolve(
      sub
        ? { status: 'verified', payload: { sub, role: 'authenticated' } }
        : { status: 'absent' },
    );
  });
  const guard = new AppThrottlerGuard(
    { throttlers: throttlerTiers({}) },
    new CountingStorage(),
    new Reflector(),
  );
  guard.onModuleInit();
  return guard;
}

async function admitted(
  guard: AppThrottlerGuard,
  req: object,
): Promise<boolean> {
  try {
    return await guard.canActivate(contextFor(req));
  } catch (error) {
    if (error instanceof ThrottlerException) return false;
    throw error;
  }
}

describe('G3.5 invitation acceptance route under the shared-NAT tracker', () => {
  beforeEach(() => jest.clearAllMocks());

  it('an authenticated invitee is metered on the verified subject, not the school address', async () => {
    const guard = setup();
    const first: boolean[] = [];
    for (let i = 0; i < 6; i += 1) {
      first.push(await admitted(guard, acceptRequest(SCHOOL_IP, 'invitee-a')));
    }
    expect(first).toEqual([true, true, true, true, true, false]);
    expect(await admitted(guard, acceptRequest(SCHOOL_IP, 'invitee-b'))).toBe(
      true,
    );
  });

  it('an unauthenticated caller shares one budget per IPv6 /64 across host bits', async () => {
    const guard = setup();
    const outcomes: boolean[] = [];
    for (const host of [
      '2001:db8:1:2::1',
      '2001:db8:1:2::2',
      '2001:db8:1:2:ffff::3',
      '2001:db8:1:2::4',
      '2001:db8:1:2::5',
      '2001:db8:1:2::6',
    ]) {
      outcomes.push(await admitted(guard, acceptRequest(host)));
    }
    expect(outcomes).toEqual([true, true, true, true, true, false]);
    expect(await admitted(guard, acceptRequest('2001:db8:1:3::1'))).toBe(true);
  });
});
