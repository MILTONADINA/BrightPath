import { DomainException } from '../common/errors';
import {
  effectDigest,
  runAcademicIntentOnce,
} from './academic-publication-intent.helper';
import {
  FakeAcademicDb,
  TEACHER,
  actorFor,
  uuid,
} from './academic-publication.spec-helper';

/** FR-017 (INV-CONC-002/008/015/019): ZERO_OR_ONE effect per intent and digest. */
describe('FR-017 intent cardinality', () => {
  const actor = actorFor(TEACHER);

  it('digests payloads independently of key order', () => {
    expect(effectDigest({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(
      effectDigest({ b: [1, { d: 3, c: 2 }], a: 1 }),
    );
    expect(effectDigest({ a: 1 })).not.toBe(effectDigest({ a: 2 }));
  });

  it('runs an effect once and replays the original result', async () => {
    const db = new FakeAcademicDb();
    const intent = uuid();
    const effect = jest.fn(async () => 'result-1');
    const load = async (ref: string) => ref;
    expect(
      await runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        intent,
        { v: 1 },
        effect,
        load,
      ),
    ).toBe('result-1');
    expect(
      await runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        intent,
        { v: 1 },
        effect,
        load,
      ),
    ).toBe('result-1');
    expect(effect).toHaveBeenCalledTimes(1);
    expect(db.rows('academic_publication_intents')).toHaveLength(1);
    expect(db.rows('audit_logs')).toEqual([
      expect.objectContaining({
        resource_id: 'result-1',
        changes: { operation: actor.operation, intent_id: intent },
      }),
    ]);
  });

  // Feature 15 FR-002/FR-003: one chained fact per effect, in the effect's
  // transaction, ids only; a fact failure rolls the effect back.
  it('appends one chained MUTATION fact with the effect, and none on replay', async () => {
    const db = new FakeAcademicDb();
    const intent = uuid();
    const run = () =>
      runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        intent,
        { v: 1 },
        async () => 'result-1',
        async (ref: string) => ref,
      );
    await run();
    await run();
    expect(db.rows('audit_facts')).toEqual([
      expect.objectContaining({
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        fact_class: 'MUTATION',
        catalogue_operation_id: actor.operation,
        intent_id: intent,
        principal_type: 'USER',
        principal_id: actor.actorId,
        decision: 'ALLOWED',
        target_ref: 'academic_publication:result-1',
      }),
    ]);
  });

  it('rolls back the effect, intent and legacy row when the chained fact write fails', async () => {
    const db = new FakeAcademicDb();
    // The chain lock is the fact write's first step; failing it fails the fact.
    db.$executeRaw = () =>
      Promise.reject(new Error('injected audit chain failure'));
    await expect(
      runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        uuid(),
        { v: 1 },
        async (tx) => {
          await (
            tx as {
              grade_versions: { create: (a: unknown) => Promise<unknown> };
            }
          ).grade_versions.create({ data: { id: 'g1' } });
          return 'g1';
        },
        async (ref: string) => ref,
      ),
    ).rejects.toMatchObject({ code: 'AUDIT.WRITE.FAILED' });
    expect(db.rows('grade_versions')).toEqual([]);
    expect(db.rows('academic_publication_intents')).toEqual([]);
    expect(db.rows('audit_logs')).toEqual([]);
    expect(db.rows('audit_facts')).toEqual([]);
  });

  it('refuses the same intent with a different payload', async () => {
    const db = new FakeAcademicDb();
    const intent = uuid();
    await runAcademicIntentOnce(
      db.asPrisma(),
      actor,
      intent,
      { v: 1 },
      async () => 'r',
      async (r) => r,
    );
    await expect(
      runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        intent,
        { v: 2 },
        async () => 'r',
        async (r) => r,
      ),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('skips the guard on replay so a moved-on grade still returns the original', async () => {
    const db = new FakeAcademicDb();
    const intent = uuid();
    await runAcademicIntentOnce(
      db.asPrisma(),
      actor,
      intent,
      {},
      async () => 'r',
      async (r) => r,
    );
    const guard = jest.fn(async () => {
      throw new DomainException('GRADE.VERSION.STALE_BASE' as never, 'stale');
    });
    await expect(
      runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        intent,
        {},
        async () => 'x',
        async (r) => r,
        guard,
      ),
    ).resolves.toBe('r');
    expect(guard).not.toHaveBeenCalled();
  });

  it('rolls the effect back when recording fails and reports a concurrent change', async () => {
    const db = new FakeAcademicDb();
    const { Prisma } = await import('@prisma/client');
    await expect(
      runAcademicIntentOnce(
        db.asPrisma(),
        actor,
        uuid(),
        {},
        async () => {
          throw new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 't',
          });
        },
        async (r) => r,
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.CONCURRENT_CHANGE' });
  });
});
