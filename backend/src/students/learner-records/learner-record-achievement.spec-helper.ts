import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  learnerRecordKit,
  type LearnerWorld,
} from './learner-record-world.spec-helper';
import type { LearnerRecordDraft } from './learner-record.types';

/**
 * J098 scenarios (LR-AC-1, 2, 3), run by the in-memory spec and by the
 * PostgreSQL repo-contract test. `setup` yields a fresh world each time.
 */
export function achievementScenarios(
  setup: () => Promise<{ prisma: PrismaService; world: LearnerWorld }>,
) {
  const start = async () => {
    const { prisma, world } = await setup();
    const kit = learnerRecordKit(prisma, world, 'student-achievement');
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
      kit.records.draft(world.tenant, actor, 'student-achievement', input);
    const read = async (page = {}, tenant = world.tenant) =>
      kit.reader.achievements(world.learner, tenant, page);
    const titles = async () =>
      (await read()).data.map((row) => String(Reflect.get(row, 'title')));
    return { prisma, world, ...kit, entry, draft, read, titles };
  };

  it('LR-AC-1: draft, publish by a second person, supersede and revoke', async () => {
    const t = await start();
    const first = await t.draft(t.entry('First'));
    await expect(t.titles()).resolves.toEqual([]);
    await t.publish(first.version_id);
    await expect(t.titles()).resolves.toEqual(['First']);
    const record = { record_id: first.record_id, reason: 'Spelling' };
    const second = await t.draft(
      t.entry('Second', '2026-03-01', { ...record, base_version: 1 }),
    );
    // LR-AC-2: the newer draft is not in force.
    await expect(t.titles()).resolves.toEqual(['First']);
    await t.publish(second.version_id);
    const page = await t.read();
    expect(page.data).toEqual([
      expect.objectContaining({
        id: first.record_id,
        title: 'Second',
        source_version: 2,
        source_version_id: second.version_id,
        is_public: false,
        points_earned: null,
      }),
    ]);
    const revoke = await t.draft({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      action: 'REVOKE',
      ...record,
      base_version: 2,
    });
    await expect(t.titles()).resolves.toEqual(['Second']);
    await t.publish(revoke.version_id);
    await expect(t.titles()).resolves.toEqual([]);
    const held = await t.lists.list(
      t.world.tenant,
      t.drafter,
      'student-achievement',
      { student_id: t.world.learner },
    );
    expect(held.meta.total).toBe(3);
    expect(held.data.filter((row) => row.content === undefined)).toHaveLength(
      1,
    );
    expect(held.data.map((row) => row.content?.achievement_date)).toContain(
      '2026-03-01',
    );
  });

  it('LR-AC-1: the drafter and an unnamed person cannot publish', async () => {
    const t = await start();
    const first = await t.draft(t.entry('First'));
    await expect(t.publish(first.version_id, t.drafter)).rejects.toMatchObject({
      response: {
        code: 'LEARNER_RECORD.PUBLISH.SELF',
        details: { next_step: 'INVITE_AND_NAME_APPROVER' },
      },
    });
    await expect(
      t.publish(first.version_id, randomUUID()),
    ).rejects.toMatchObject({
      response: {
        code: 'LEARNER_RECORD.APPROVER.NOT_NAMED',
        details: { next_step: 'INVITE_AND_NAME_APPROVER' },
      },
    });
    await expect(t.draft(t.entry('X'), randomUUID())).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.AUTHORITY.NOT_GRANTED' },
    });
    await expect(t.titles()).resolves.toEqual([]);
  });

  it('LR-AC-1: stale, repeated and empty corrections are refused', async () => {
    const t = await start();
    const first = await t.draft(t.entry('First'));
    const record = { record_id: first.record_id, reason: 'Fix' };
    const revoke = (base_version: number): LearnerRecordDraft => ({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      action: 'REVOKE',
      ...record,
      base_version,
    });
    await expect(t.draft(revoke(1))).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.NOTHING_TO_REVOKE' },
    });
    const second = await t.draft(
      t.entry('Second', '2026-03-01', { ...record, base_version: 1 }),
    );
    await expect(
      t.draft(t.entry('Late', '2026-03-01', { ...record, base_version: 1 })),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.STALE' },
    });
    await t.publish(second.version_id);
    await expect(t.publish(second.version_id)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED' },
    });
    await expect(t.publish(first.version_id)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.VERSION.STALE' },
    });
    await expect(
      t.draft(t.entry('NoReason', '2026-03-01', { ...record, reason: ' ' })),
    ).rejects.toThrow('reason');
    await expect(
      t.draft(t.entry('NoRecord', '2026-03-01', { base_version: 1 })),
    ).rejects.toThrow('record_id is required');
    await expect(
      t.draft(
        t.entry('Gone', '2026-03-01', {
          ...record,
          record_id: randomUUID(),
          base_version: 1,
        }),
      ),
    ).rejects.toThrow('Record not found');
    await expect(
      t.draft({ intent_id: randomUUID(), student_id: t.world.learner }),
    ).rejects.toThrow('content is missing');
  });

  it('LR-AC-4: a replayed write applies once and a reused intent conflicts', async () => {
    const t = await start();
    const input = t.entry('Once');
    const first = await t.draft(input);
    await expect(t.draft({ ...input })).resolves.toEqual(first);
    await expect(
      t.draft({ ...input, achievement: t.entry('Other').achievement }),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.INTENT.CONFLICT' },
    });
    const intent = randomUUID();
    const publish = () => t.publish(first.version_id, t.approver, intent);
    const published = await publish();
    await expect(publish()).resolves.toEqual(published);
    const other = await t.draft(t.entry('Another'));
    await expect(
      t.publish(other.version_id, t.approver, intent),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.INTENT.CONFLICT' },
    });
    await expect(t.titles()).resolves.toEqual(['Once']);
  });

  it('LR-AC-3: another school or tenant reads and writes nothing', async () => {
    const t = await start();
    const { world } = t;
    await expect(
      t.draft(t.entry('X', '2026-03-01', { student_id: world.siblingLearner })),
    ).rejects.toThrow('Student not found');
    const first = await t.draft(t.entry('Mine'));
    const stranger = randomUUID();
    t.authority.name(world.siblingSchool, 'student-achievement', stranger);
    const notNamed = {
      response: { code: 'LEARNER_RECORD.APPROVER.NOT_NAMED' },
    };
    const notGranted = {
      response: { code: 'LEARNER_RECORD.AUTHORITY.NOT_GRANTED' },
    };
    // Named only at the sibling school, or calling from another tenant.
    await expect(t.publish(first.version_id, stranger)).rejects.toMatchObject(
      notNamed,
    );
    await expect(
      t.publish(first.version_id, t.approver, randomUUID(), world.otherTenant),
    ).rejects.toMatchObject(notNamed);
    await expect(
      t.lists.list(world.tenant, stranger, 'student-achievement', {}),
    ).rejects.toMatchObject(notGranted);
    await expect(
      t.lists.list(world.otherTenant, t.approver, 'student-achievement', {}),
    ).rejects.toMatchObject(notGranted);
    const also = await t.draft(t.entry('Also'));
    const own = await t.lists.list(
      world.tenant,
      t.approver,
      'student-achievement',
      {},
    );
    expect(own.data.map((row) => row.version_id).sort()).toEqual(
      [first.version_id, also.version_id].sort(),
    );
    await t.publish(first.version_id);
    await expect(t.read({}, world.otherTenant)).resolves.toMatchObject({
      data: [],
    });
    // A learner now of the sibling school does not carry the other's entry.
    const move = (organization_id: string) =>
      t.prisma.students.update({
        where: { id: world.learner },
        data: { organization_id },
      });
    await move(world.siblingSchool);
    await expect(t.titles()).resolves.toEqual([]);
    await move(world.school);
    await expect(t.titles()).resolves.toEqual(['Mine']);
  });

  it('LR-AC-2: legacy rows and entries in force page together, newest first', async () => {
    const t = await start();
    const legacy = (title: string, day: string) =>
      t.prisma.student_achievements.create({
        data: {
          tenant_id: t.world.tenant,
          student_id: t.world.learner,
          achievement_type: 'sport',
          title,
          achievement_date: new Date(`${day}T00:00:00.000Z`),
        },
      });
    await legacy('L-jan', '2026-01-01');
    await legacy('L-mar', '2026-03-01');
    for (const [title, day] of [
      ['G-feb', '2026-02-01'],
      ['G-apr', '2026-04-01'],
    ]) {
      await t.publish((await t.draft(t.entry(title, day))).version_id);
    }
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await t.read({ limit: 1, cursor });
      expect(page.meta.total).toBe(4);
      seen.push(...page.data.map((row) => String(Reflect.get(row, 'title'))));
      cursor = page.meta.nextCursor ?? undefined;
      // Bounded: a cursor that does not advance fails instead of spinning.
    } while (cursor && seen.length < 8);
    expect(seen).toEqual(['G-apr', 'L-mar', 'G-feb', 'L-jan']);
    await expect(t.read({ cursor: randomUUID() })).resolves.toMatchObject({
      data: [],
    });
  });

  it('LR-AC-2: a withdrawn learner keeps the history and it can be corrected', async () => {
    const t = await start();
    const first = await t.draft(t.entry('Kept'));
    await t.publish(first.version_id);
    await t.prisma.students.update({
      where: { id: t.world.learner },
      data: { deleted_at: new Date() },
    });
    await expect(t.titles()).resolves.toEqual(['Kept']);
    const held = await t.lists.list(
      t.world.tenant,
      t.approver,
      'student-achievement',
      { student_id: t.world.learner },
    );
    expect(held.meta.total).toBe(1);
    await expect(t.draft(t.entry('New'))).rejects.toThrow('Student not found');
    const revoke = await t.draft({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      record_id: first.record_id,
      base_version: 1,
      action: 'REVOKE',
      reason: 'Issued in error',
    });
    await t.publish(revoke.version_id);
    await expect(t.titles()).resolves.toEqual([]);
  });

  it('LR-AC-3: a year or term of another tenant is refused', async () => {
    const t = await start();
    for (const field of ['academic_year_id', 'term_id']) {
      const input = t.entry('Ref');
      await expect(
        t.draft({
          ...input,
          achievement: { ...input.achievement!, [field]: randomUUID() },
        }),
      ).rejects.toThrow('not found');
    }
  });
}
