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
