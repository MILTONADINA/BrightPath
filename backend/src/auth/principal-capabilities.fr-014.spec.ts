import { randomUUID } from 'node:crypto';
import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import {
  applyNarrowing,
  narrowedShape,
} from './principal-grant-transition.helper';
import {
  ADMIN,
  HOUR,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  TEACHER,
  grant,
} from './principal-capabilities.spec-helper';

const A = 'test.fixture.subject_a';
const B = 'test.fixture.subject_b';

/** FR-014: narrowing changes one live grant at a boundary, keeps history, and delayed work observes it. */
describe('FR-014 narrowing at an effective boundary', () => {
  beforeAll(() => {
    for (const op of [A, B]) {
      PRINCIPAL_OPERATION_METADATA[op] = {
        operationId: op,
        scope: 'SCHOOL',
        relationship: 'NONE',
        purpose: 'NONE',
        time: 'GRANT_WINDOW',
        mfa: 'NONE',
        duty: 'NONE',
        delegable: false,
        paths: AUTHORITY_PATHS,
      };
    }
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[A];
    delete PRINCIPAL_OPERATION_METADATA[B];
  });

  const narrow = async (boundary: Date) => {
    const g = grant({ principal_id: TEACHER, operations: [A, B] });
    const store = new MemoryGrantStore([g]);
    const next = await applyNarrowing(
      store,
      {
        tenantId: T1,
        actorId: ADMIN,
        grant: g,
        expectedVersion: 1,
        intentId: randomUUID(),
        digest: 'd'.repeat(64),
        reason: null,
        now: NOW,
      },
      { operations: [A], effective_at: boundary },
    );
    return { g, store, next };
  };
  const work = (operationId: string, extra = {}) => ({
    path: 'job' as const,
    tenantId: T1,
    organizationId: SCHOOL_A,
    principalId: TEACHER,
    operationId,
    initiatedAt: NOW,
    ...extra,
  });

  it('keeps the old version live until the boundary and the narrower one after it', async () => {
    const boundary = new Date(NOW.getTime() + HOUR);
    const { g, store, next } = await narrow(boundary);
    expect(g.effective_to).toEqual(boundary);
    expect(next).toEqual(
      expect.objectContaining({
        parent_grant_id: g.id,
        operations: [A],
        effective_from: boundary,
        version: 2,
      }),
    );
    expect((await recheckDelayedWork(store, work(B), NOW)).outcome).toBe(
      'PROCEED',
    );
    const after = new Date(boundary.getTime() + 1);
    expect((await recheckDelayedWork(store, work(B), after)).outcome).toBe(
      'DENY',
    );
    expect((await recheckDelayedWork(store, work(A), after)).outcome).toBe(
      'PROCEED',
    );
    expect(store.grants).toHaveLength(2);
    expect(store.events).toEqual([
      expect.objectContaining({
        kind: 'NARROWED',
        from_version: 1,
        to_version: 2,
      }),
    ]);
  });

  it.each(['replay', 'event', 'export', 'file', 'job'] as const)(
    '%s queued before the boundary observes the narrower scope',
    async (path) => {
      const { store } = await narrow(NOW);
      expect(
        (
          await recheckDelayedWork(
            store,
            { ...work(B), path },
            new Date(NOW.getTime() + 1),
          )
        ).outcome,
      ).toBe('DENY');
    },
  );

  it('an external effect already initiated enters restricted reconciliation', async () => {
    const { store } = await narrow(NOW);
    const r = await recheckDelayedWork(
      store,
      work(B, { path: 'provider_effect', externalEffectInitiated: true }),
      new Date(NOW.getTime() + 1),
    );
    expect(r.outcome).toBe('RECONCILE');
  });

  it('refuses a change that widens or changes nothing', () => {
    const g = grant({
      operations: [A],
      effective_to: new Date(NOW.getTime() + HOUR),
    });
    expect(() => narrowedShape(g, { operations: [A, B] })).toThrow();
    expect(() => narrowedShape(g, { effective_to: null })).toThrow();
    expect(() => narrowedShape(g, {})).toThrow();
  });
});
