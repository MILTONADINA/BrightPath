import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  applyNarrowing,
  applyReinstatement,
  applyRevocation,
  boundaryAt,
  narrowedShape,
  replayTransition,
  type TransitionInput,
} from './principal-grant-transition.helper';
import type { GrantRecord } from './principal-grant.store';

const NOW = new Date('2026-06-01T00:00:00Z');
const FUTURE = new Date('2026-07-01T00:00:00Z');
const PAST = new Date('2026-05-01T00:00:00Z');

const grant = (over: Partial<GrantRecord> = {}): GrantRecord => ({
  id: 'g1',
  tenant_id: 't1',
  scope_kind: 'SCHOOL',
  organization_id: 'org-1',
  principal_id: 'p1',
  operations: ['a', 'b'],
  purposes: [],
  forbidden_purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  effective_from: PAST,
  effective_to: null,
  status: 'ACTIVE',
  version: 3,
  parent_grant_id: null,
  granted_by: 'x',
  intent_id: 'old',
  request_digest: 'd0',
  grant_key: 'k0',
  created_at: PAST,
  ...over,
});
const input = (over: Partial<TransitionInput> = {}): TransitionInput => ({
  tenantId: 't1',
  actorId: 'actor',
  grant: grant(),
  expectedVersion: 3,
  intentId: 'intent-1',
  digest: 'dg',
  reason: 'why',
  now: NOW,
  ...over,
});
function store(over: Record<string, unknown> = {}) {
  return {
    findEventByIntent: jest.fn().mockResolvedValue(null),
    findGrant: jest.fn().mockResolvedValue(grant({ version: 4 })),
    transitionGrant: jest.fn().mockResolvedValue(1),
    appendEvent: jest.fn().mockResolvedValue(undefined),
    createGrant: jest
      .fn()
      .mockImplementation((g) =>
        Promise.resolve({ ...g, id: 'g2', created_at: NOW }),
      ),
    ...over,
  };
}
const code = async (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e) => (e as { code?: string }).code ?? e,
  );
const codeSync = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return null;
};

describe('replayTransition', () => {
  it('returns null for a new intent, the stored grant for the same body, a conflict for a changed body', async () => {
    expect(
      await replayTransition(store() as never, 't1', 'i', 'dg'),
    ).toBeNull();
    const s = store({
      findEventByIntent: jest
        .fn()
        .mockResolvedValue({ request_digest: 'dg', grant_id: 'g1' }),
    });
    expect((await replayTransition(s as never, 't1', 'i', 'dg'))?.id).toBe(
      'g1',
    );
    expect(s.findGrant).toHaveBeenCalledWith('t1', 'g1');
    await expect(
      replayTransition(s as never, 't1', 'i', 'other'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('boundaryAt', () => {
  it('never lies in the past', () => {
    expect(boundaryAt(FUTURE, NOW)).toBe(FUTURE);
    expect(boundaryAt(PAST, NOW)).toBe(NOW);
    expect(boundaryAt(null, NOW)).toBe(NOW);
    expect(boundaryAt(undefined, NOW)).toBe(NOW);
  });
});

describe('applyRevocation', () => {
  it('revokes immediately, tenant-scoped, with a version CAS and an event', async () => {
    const s = store();
    await applyRevocation(s as never, input(), null);
    expect(s.transitionGrant).toHaveBeenCalledWith({
      tenantId: 't1',
      grantId: 'g1',
      expectedVersion: 3,
      expectedStatus: 'ACTIVE',
      patch: { status: 'REVOKED', effective_to: NOW, version: 4 },
    });
    expect(s.appendEvent.mock.calls[0][0]).toMatchObject({
      kind: 'REVOKED',
      from_version: 3,
      to_version: 4,
      organization_id: 'org-1',
      intent_id: 'intent-1',
      request_digest: 'dg',
      reason: 'why',
      actor_id: 'actor',
    });
  });

  it('keeps a future-dated revocation ACTIVE until its boundary', async () => {
    const s = store();
    await applyRevocation(s as never, input(), FUTURE);
    expect(s.transitionGrant.mock.calls[0][0].patch).toEqual({
      status: 'ACTIVE',
      effective_to: FUTURE,
      version: 4,
    });
  });

  it('answers a typed version conflict when the compare-and-set loses the race', async () => {
    const s = store({ transitionGrant: jest.fn().mockResolvedValue(0) });
    expect(await code(applyRevocation(s as never, input(), null))).toBe(
      ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
    );
    expect(s.appendEvent).not.toHaveBeenCalled();
  });
});

describe('applyReinstatement', () => {
  it('reinstates a revoked grant and records the event at now', async () => {
    const s = store();
    await applyReinstatement(
      s as never,
      input({ grant: grant({ status: 'REVOKED' }) }),
      FUTURE,
    );
    expect(s.transitionGrant.mock.calls[0][0]).toMatchObject({
      expectedStatus: 'REVOKED',
      patch: { status: 'ACTIVE', effective_to: FUTURE, version: 4 },
    });
    expect(s.appendEvent.mock.calls[0][0]).toMatchObject({
      kind: 'REINSTATED',
      effective_at: NOW,
    });
  });

  it('refuses an expiry that is not in the future and a lost race', async () => {
    const s = store();
    expect(await code(applyReinstatement(s as never, input(), PAST))).toBe(
      ErrorCode.VALIDATION_FIELD_INVALID,
    );
    expect(s.transitionGrant).not.toHaveBeenCalled();
    const lost = store({ transitionGrant: jest.fn().mockResolvedValue(0) });
    expect(await code(applyReinstatement(lost as never, input(), null))).toBe(
      ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
    );
  });
});

describe('narrowedShape', () => {
  const NOT_NARROWER = ErrorCode.ACCESS_GRANT_NOT_NARROWER;

  it('returns the narrower shape and refuses widening or no-ops', () => {
    expect(narrowedShape(grant(), { operations: ['a'] })).toMatchObject({
      operations: ['a'],
    });
    expect(
      codeSync(() => narrowedShape(grant(), { operations: ['a', 'zzz'] })),
    ).toBe(NOT_NARROWER);
    expect(codeSync(() => narrowedShape(grant(), { operations: [] }))).toBe(
      NOT_NARROWER,
    );
    expect(codeSync(() => narrowedShape(grant(), {}))).toBe(NOT_NARROWER);
  });

  it('only allows adding forbidden purposes, keeping purposes inside the current set and shortening expiry', () => {
    expect(
      narrowedShape(grant(), { forbidden_purposes: ['x'] }).forbidden_purposes,
    ).toEqual(['x']);
    expect(
      codeSync(() =>
        narrowedShape(grant({ forbidden_purposes: ['x'] }), {
          forbidden_purposes: [],
          operations: ['a'],
        }),
      ),
    ).toBe(NOT_NARROWER);
    const scoped = grant({ purposes: ['p', 'q'] });
    expect(narrowedShape(scoped, { purposes: ['p'] }).purposes).toEqual(['p']);
    expect(codeSync(() => narrowedShape(scoped, { purposes: ['zzz'] }))).toBe(
      NOT_NARROWER,
    );
    expect(codeSync(() => narrowedShape(scoped, { purposes: [] }))).toBe(
      NOT_NARROWER,
    );
    const bounded = grant({ effective_to: FUTURE });
    const sooner = new Date('2026-06-15T00:00:00Z');
    expect(narrowedShape(bounded, { effective_to: sooner }).effective_to).toBe(
      sooner,
    );
    expect(
      codeSync(() =>
        narrowedShape(bounded, {
          effective_to: new Date('2026-08-01T00:00:00Z'),
        }),
      ),
    ).toBe(NOT_NARROWER);
    expect(codeSync(() => narrowedShape(bounded, { effective_to: null }))).toBe(
      NOT_NARROWER,
    );
  });
});

describe('applyNarrowing', () => {
  it('shortening only the expiry updates the same grant in place', async () => {
    const s = store();
    const bounded = grant({ effective_to: FUTURE });
    const sooner = new Date('2026-06-15T00:00:00Z');
    await applyNarrowing(s as never, input({ grant: bounded }), {
      effective_to: sooner,
    });
    expect(s.transitionGrant.mock.calls[0][0].patch).toEqual({
      effective_to: sooner,
      version: 4,
    });
    expect(s.createGrant).not.toHaveBeenCalled();
    expect(s.appendEvent.mock.calls[0][0]).toMatchObject({
      kind: 'NARROWED',
      grant_id: 'g1',
    });
  });

  it('removing access supersedes the old version and creates a child grant with a new key', async () => {
    const s = store();
    const created = await applyNarrowing(s as never, input(), {
      operations: ['a'],
    });
    expect(s.transitionGrant.mock.calls[0][0].patch).toEqual({
      status: 'SUPERSEDED',
      effective_to: NOW,
      version: 4,
    });
    expect(s.createGrant.mock.calls[0][0]).toMatchObject({
      operations: ['a'],
      status: 'ACTIVE',
      version: 4,
      parent_grant_id: 'g1',
      effective_from: NOW,
      granted_by: 'actor',
      intent_id: 'intent-1',
      request_digest: 'dg',
      tenant_id: 't1',
      organization_id: 'org-1',
    });
    expect(s.createGrant.mock.calls[0][0].grant_key).toMatch(/^[0-9a-f]{64}$/);
    expect(s.createGrant.mock.calls[0][0].grant_key).not.toBe('k0');
    expect(created.id).toBe('g2');
    expect(s.appendEvent.mock.calls[0][0]).toMatchObject({
      kind: 'NARROWED',
      grant_id: 'g2',
      to_version: 4,
    });
  });

  it('keeps the old version live until a future boundary and loses cleanly to a race', async () => {
    const s = store();
    await applyNarrowing(s as never, input(), {
      operations: ['a'],
      effective_at: FUTURE,
    });
    expect(s.transitionGrant.mock.calls[0][0].patch).toEqual({
      status: 'ACTIVE',
      effective_to: FUTURE,
      version: 4,
    });
    expect(s.createGrant.mock.calls[0][0].effective_from).toBe(FUTURE);
    const lost = store({ transitionGrant: jest.fn().mockResolvedValue(0) });
    expect(
      await code(applyNarrowing(lost as never, input(), { operations: ['a'] })),
    ).toBe(ErrorCode.ACCESS_GRANT_VERSION_CONFLICT);
    expect(lost.createGrant).not.toHaveBeenCalled();
  });
});
