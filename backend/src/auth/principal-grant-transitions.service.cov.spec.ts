import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import {
  applyNarrowing,
  applyReinstatement,
  applyRevocation,
  replayTransition,
} from './principal-grant-transition.helper';

jest.mock('../common/graph-principal-capabilities-policy-helper', () => ({
  evaluatePrincipalAuthority: jest.fn(),
}));
jest.mock('./principal-grant-transition.helper', () => ({
  applyNarrowing: jest.fn(async () => ({ id: 'narrowed' })),
  applyReinstatement: jest.fn(async () => ({ id: 'reinstated' })),
  applyRevocation: jest.fn(async () => ({ id: 'revoked' })),
  replayTransition: jest.fn(async () => null),
}));

const authority = evaluatePrincipalAuthority as jest.Mock;
const replay = replayTransition as jest.Mock;
const revokeApply = applyRevocation as jest.Mock;
const reinstateApply = applyReinstatement as jest.Mock;
const narrowApply = applyNarrowing as jest.Mock;

const actor = {
  tenantId: 'tenant-1',
  principalId: 'actor-1',
  mfaVerified: true,
  impersonated: false,
};

function grant(over: Record<string, unknown> = {}) {
  return {
    id: 'grant-1',
    organization_id: 'org-1',
    scope_kind: 'SCHOOL',
    principal_id: 'other-1',
    operations: ['op.read'],
    ...over,
  };
}

function harness(found: unknown = grant()) {
  const store = {
    findGrant: jest.fn().mockResolvedValue(found),
    // Reinstatement reads the duties held and the forbidden pairs.
    findLiveGrantSet: jest
      .fn()
      .mockResolvedValue({ grants: [], complete: true }),
    dutyConflicts: jest.fn().mockResolvedValue([]),
    lockPerson: jest.fn().mockResolvedValue(undefined),
    findHeldDuties: jest.fn().mockResolvedValue([]),
    transaction: jest.fn((fn: (s: unknown) => Promise<unknown>) => fn(store)),
  };
  const caps = {
    store: () => store,
    delegableSet: jest.fn().mockResolvedValue({
      operations: [{ operationId: 'op.read' }],
      authorityStamp: 'stamp-1',
    }),
  };
  return { store, svc: new PrincipalGrantTransitionsService(caps as never) };
}

const dto = {
  intent_id: 'idem-test-1',
  expected_version: 1,
  reason: 'because',
  effective_at: '2024-01-02T00:00:00.000Z',
};

beforeEach(() => {
  authority.mockReset().mockResolvedValue({ allowed: true });
  replay.mockReset().mockResolvedValue(null);
  revokeApply.mockClear();
  reinstateApply.mockClear();
  narrowApply.mockClear();
});

describe('PrincipalGrantTransitionsService uncovered branches', () => {
  it('hides a grant the actor may not manage and a grant above their ceiling', async () => {
    const missing = harness(null);
    await expect(
      missing.svc.authorizeOnGrant(
        missing.store as never,
        actor as never,
        'grant-1',
        'revoke',
        new Date(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_NOT_FOUND,
    });

    authority.mockResolvedValue({ allowed: false, reason: 'scope' });
    const denied = harness();
    await expect(
      denied.svc.authorizeOnGrant(
        denied.store as never,
        actor as never,
        'grant-1',
        'revoke',
        new Date(),
      ),
    ).rejects.toBeInstanceOf(DomainException);

    authority.mockResolvedValue({ allowed: true });
    const ceiling = harness(grant({ operations: ['op.secret'] }));
    await expect(
      ceiling.svc.authorizeOnGrant(
        ceiling.store as never,
        actor as never,
        'grant-1',
        'revoke',
        new Date(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    });
  });

  it('replays a revoke without applying a second transition', async () => {
    replay.mockResolvedValue({ id: 'replayed' });
    const { svc } = harness();
    await expect(
      svc.revoke(actor as never, 'grant-1', dto as never),
    ).resolves.toEqual({ id: 'replayed' });
    expect(revokeApply).not.toHaveBeenCalled();
  });

  it('revokes with a null reason and a null effective date', async () => {
    const { svc } = harness();
    await expect(
      svc.revoke(actor as never, 'grant-1', {
        intent_id: 'idem-test-1',
        expected_version: 1,
      } as never),
    ).resolves.toEqual({ id: 'revoked' });
    expect(revokeApply.mock.calls[0][1]).toMatchObject({ reason: null });
    expect(revokeApply.mock.calls[0][2]).toBeNull();
  });

  it('refuses reinstatement while impersonating, of self, or with a stale stamp', async () => {
    const { svc } = harness();
    await expect(
      svc.reinstate({ ...actor, impersonated: true } as never, 'grant-1', {
        ...dto,
        grantor_authority_stamp: 'stamp-1',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_SELF_ESCALATION });

    const self = harness(grant({ principal_id: actor.principalId }));
    await expect(
      self.svc.reinstate(actor as never, 'grant-1', {
        ...dto,
        grantor_authority_stamp: 'stamp-1',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_SELF_ESCALATION });

    const stale = harness();
    await expect(
      stale.svc.reinstate(actor as never, 'grant-1', {
        ...dto,
        grantor_authority_stamp: 'other',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_STALE_GRANTOR });
  });

  it('reinstates and narrows, including an omitted effective end', async () => {
    const { svc } = harness();
    await expect(
      svc.reinstate(actor as never, 'grant-1', {
        ...dto,
        grantor_authority_stamp: 'stamp-1',
        effective_to: null,
      } as never),
    ).resolves.toEqual({ id: 'reinstated' });
    expect(reinstateApply.mock.calls[0][2]).toBeNull();

    replay.mockResolvedValueOnce({ id: 'narrow-replay' });
    await expect(
      svc.narrow(actor as never, 'grant-1', dto as never),
    ).resolves.toEqual({ id: 'narrow-replay' });

    const self = harness(grant({ principal_id: actor.principalId }));
    await expect(
      self.svc.narrow(actor as never, 'grant-1', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    });

    await expect(
      svc.narrow(actor as never, 'grant-1', {
        intent_id: 'idem-test-1',
        expected_version: 2,
        operations: ['op.read'],
        purposes: [],
        forbidden_purposes: [],
      } as never),
    ).resolves.toEqual({ id: 'narrowed' });
    expect(narrowApply.mock.calls[0][2].effective_to).toBeUndefined();
  });
});
