import {
  FakeLearnerMembershipPrisma,
  UniqueViolation,
} from './learner-membership-fake-prisma';

describe('FakeLearnerMembershipPrisma uncovered operators', () => {
  it('treats a missing where and an undefined field as a match, and a date as equal by instant', async () => {
    const db = new FakeLearnerMembershipPrisma();
    const when = new Date('2026-11-01T00:00:00.000Z');
    db.seed('audit_logs', {
      tenant_id: 't1',
      created_at: when,
      note: undefined,
    });
    const found = await db.audit_logs.findFirst({
      where: { created_at: when, note: undefined },
    });
    expect(found.tenant_id).toBe('t1');
  });

  it('matches gt and refuses a nested object that is not a row', async () => {
    const db = new FakeLearnerMembershipPrisma();
    db.seed('students', { tenant_id: 't2', admission_number: 'b' });
    db.seed('students', { tenant_id: 't1', admission_number: 'a' });
    const gt = await db.students.findMany({
      where: { admission_number: { gt: 'a' } },
    });
    expect(gt).toHaveLength(1);
    expect(gt[0].admission_number).toBe('b');
    await expect(
      db.students.findFirst({ where: { admission_number: { contains: 'a' } } }),
    ).resolves.toBeNull();
  });

  it('throws on an unknown model, skips dollar props, and raises unique violations', async () => {
    const db = new FakeLearnerMembershipPrisma();
    expect((db as unknown as { $queryRaw: unknown }).$queryRaw).toBeUndefined();
    expect(() => (db as unknown as { grades: unknown }).grades).toThrow(
      'feature 22 must not touch model grades',
    );
    db.seed('progression_batches', {
      tenant_id: 't1',
      intent_id: 'idem-test-1',
    });
    await expect(
      db.progression_batches.create({
        data: { tenant_id: 't1', intent_id: 'idem-test-1' },
      }),
    ).rejects.toBeInstanceOf(UniqueViolation);
    db.seed('learner_memberships', {
      status: 'active',
      tenant_id: 't1',
      learner_id: 'learner-1',
      period_id: 'period-1',
    });
    await expect(
      db.learner_memberships.create({
        data: {
          status: 'active',
          tenant_id: 't1',
          learner_id: 'learner-1',
          period_id: 'period-1',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('updates a matching row and refuses a missing one', async () => {
    const db = new FakeLearnerMembershipPrisma();
    const row = db.seed('students', { tenant_id: 't1', full_name: 'A' });
    const updated = await db.students.update({
      where: { id: row.id },
      data: { full_name: 'B' },
    });
    expect(updated.full_name).toBe('B');
    await expect(
      db.students.update({
        where: { id: 'missing' },
        data: { full_name: 'C' },
      }),
    ).rejects.toThrow('no students row to update');
  });
});
