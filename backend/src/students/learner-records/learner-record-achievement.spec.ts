import { randomUUID } from 'node:crypto';
import { achievementScenarios } from './learner-record-achievement.spec-helper';
import { versionsInForce } from './learner-record-in-force.helper';
import type { LearnerRecordDraft } from './learner-record.types';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { learnerRecordKit, newWorld } from './learner-record-world.spec-helper';

describe('feature 03 J098 student achievement records', () => {
  achievementScenarios(async () => {
    const world = newWorld();
    return { prisma: memoryPrisma(world).prisma, world };
  });

  // Some predicates are also implied by another one, so this pins them as sent.
  it('LR-AC-3: every read of the record tables names tenant and school', async () => {
    const world = newWorld();
    const { prisma, tables } = memoryPrisma(world);
    const family = 'student-achievement';
    const kit = learnerRecordKit(prisma, world, family);
    const spies = [
      tables.learner_record_versions,
      tables.learner_record_publications,
    ].flatMap((table) => [
      jest.spyOn(table, 'findMany'),
      jest.spyOn(table, 'findFirst'),
      jest.spyOn(table, 'count'),
    ]);
    const draft = (extra = {}) =>
      kit.records.draft(world.tenant, kit.drafter, family, {
        intent_id: randomUUID(),
        student_id: world.learner,
        achievement: {
          achievement_type: 'academic',
          title: 'T',
          achievement_date: '2026-03-01',
        },
        ...extra,
      });
    const first = await draft();
    await kit.publish(first.version_id);
    const fix = { record_id: first.record_id, reason: 'Fix' };
    await draft({ ...fix, base_version: 1 });
    await draft({ ...fix, base_version: 2, action: 'REVOKE' });
    await kit.lists.list(world.tenant, kit.drafter, family, {});
    await kit.reader.achievements(world.learner, world.tenant);
    // Publication looks a version up by its own id and derives the school.
    const wheres = spies
      .flatMap((spy) => spy.mock.calls.map(([query]) => query))
      // The school-derivation query asks which schools hold the family.
      .filter((query) => !query || !('distinct' in query))
      .map((query) => query?.where)
      .filter((where) => !where || !('id' in where));
    expect(wheres.length).toBeGreaterThan(8);
    for (const where of wheres) {
      expect(where).toMatchObject({ tenant_id: world.tenant });
      expect([world.school, { in: [world.school] }]).toContainEqual(
        where?.organization_id,
      );
    }
  });

  // Unique-key replays: the PGlite socket drops a connection on a database
  // error, so these two schools are exercised in memory only.
  const start = async () => {
    const world = newWorld();
    const { prisma } = memoryPrisma(world);
    const family = 'student-achievement';
    const kit = learnerRecordKit(prisma, world, family);
    const entry = (
      title: string,
      day = '2026-03-01',
      extra: Partial<LearnerRecordDraft> = {},
    ): LearnerRecordDraft => ({
      intent_id: randomUUID(),
      student_id: world.learner,
      achievement: {
        achievement_type: 'academic',
        title,
        achievement_date: day,
      },
      ...extra,
    });
    const draft = (input: LearnerRecordDraft, actor = kit.drafter) =>
      kit.records.draft(world.tenant, actor, family, input);
    return { prisma, world, ...kit, entry, draft };
  };

  it('LR-AC-3: the sibling school cannot replay or correct this school', async () => {
    const t = await start();
    const { world } = t;
    const family = 'student-achievement';
    t.authority.drafters.set(`${t.approver}|${family}`, world.siblingSchool);
    t.authority.name(world.siblingSchool, family, t.drafter);
    const input = t.entry('Mine');
    const first = await t.draft(input);
    const intent = randomUUID();
    await t.publish(first.version_id, t.approver, intent);
    const other = t.entry('Theirs', '2026-03-01', {
      student_id: world.siblingLearner,
    });
    // The intent of this school answers nothing to the sibling school.
    await expect(
      t.draft({ ...other, intent_id: input.intent_id }, t.approver),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.STALE' },
    });
    const theirs = await t.draft(other, t.approver);
    await expect(
      t.publish(theirs.version_id, t.drafter, intent),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED' },
    });
    await t.prisma.students.update({
      where: { id: world.learner },
      data: { organization_id: world.siblingSchool },
    });
    await expect(
      t.draft(
        t.entry('Taken', '2026-03-01', {
          record_id: first.record_id,
          base_version: 1,
          reason: 'Fix',
        }),
        t.approver,
      ),
    ).rejects.toThrow('Record not found');
  });
  it('LR-AC-2: a revocation in force is not returned by the in-force read', async () => {
    const t = await start();
    const first = await t.draft(t.entry('Mine'));
    await t.publish(first.version_id);
    const revoke = await t.draft({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      record_id: first.record_id,
      base_version: 1,
      action: 'REVOKE',
      reason: 'Wrong',
    });
    await t.publish(revoke.version_id);
    await expect(
      versionsInForce(
        t.prisma,
        { tenantId: t.world.tenant, organizationId: t.world.school },
        'student-achievement',
        {},
      ),
    ).resolves.toEqual([]);
  });
});
