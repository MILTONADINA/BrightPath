import { randomUUID } from 'node:crypto';
import { PayloadTooLargeException } from '@nestjs/common';
import { DenyAllActivityCapabilityGrants } from '../../activities/activities-capability-grants.port';
import { DefaultLearnerRecordAuthority } from './learner-record-authority.port';
import { versionsInForce } from './learner-record-in-force.helper';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { learnerRecordKit, newWorld } from './learner-record-world.spec-helper';

const family = 'student-achievement';

function setup(kind: 'student-achievement' | 'student-certificate' = family) {
  const world = newWorld();
  const { prisma, tables } = memoryPrisma(world);
  const kit = learnerRecordKit(prisma, world, kind);
  const content =
    kind === family
      ? {
          achievement: {
            achievement_type: 'academic',
            title: 'T',
            achievement_date: '2026-03-01',
          },
        }
      : { certificate: { certificate_type: 'leaving', title: 'C' } };
  const input = () => ({
    intent_id: randomUUID(),
    student_id: world.learner,
    ...content,
  });
  return { world, prisma, tables, ...kit, input };
}

describe('learner record edges', () => {
  it('FR-013: the drafting authority on its own names nobody as approver', async () => {
    const authority = new DefaultLearnerRecordAuthority(
      new DenyAllActivityCapabilityGrants(),
    );
    await expect(authority.isNamedApprover()).resolves.toBe(false);
  });

  it('LR-AC-4: a failure other than a duplicate is not reported as a conflict', async () => {
    const t = setup();
    t.tables.audit_logs.create = () =>
      Promise.reject(new Error('audit store down'));
    await expect(
      t.records.draft(t.world.tenant, t.drafter, family, t.input()),
    ).rejects.toThrow('audit store down');
  });

  it('LR-AC-4: two writes of one intent at once apply once', async () => {
    const t = setup();
    const input = t.input();
    const draft = () =>
      t.records.draft(t.world.tenant, t.drafter, family, input);
    const [one, two] = await Promise.all([draft(), draft()]);
    expect(two).toEqual(one);
    expect(t.tables.learner_record_versions.rows).toHaveLength(1);
    const intent = randomUUID();
    const publish = () => t.publish(one.version_id, t.approver, intent);
    const [first, second] = await Promise.all([publish(), publish()]);
    expect(second).toEqual(first);
    expect(t.tables.learner_record_publications.rows).toHaveLength(1);
  });

  it('refuses the loser of two different writes at once', async () => {
    const t = setup();
    const first = await t.records.draft(
      t.world.tenant,
      t.drafter,
      family,
      t.input(),
    );
    const correct = () =>
      t.records.draft(t.world.tenant, t.drafter, family, {
        ...t.input(),
        record_id: first.record_id,
        base_version: 1,
        reason: 'Fix',
      });
    const drafts = await Promise.allSettled([correct(), correct()]);
    expect(drafts.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const publications = await Promise.allSettled([
      t.publish(first.version_id),
      t.publish(first.version_id),
    ]);
    expect(publications[1]).toMatchObject({
      reason: {
        response: { code: 'LEARNER_RECORD.VERSION.ALREADY_PUBLISHED' },
      },
    });
  });

  it('INV-TRUTH-006: refuses versions past the materialisation ceiling', async () => {
    const t = setup();
    const batch = Array.from({ length: 500 }, (_, n) => ({
      id: `v${n}`,
      record_id: `r${n}`,
      record_version: 1,
      action: 'SET',
    }));
    // 401 full batches are 200,500 rows, over the 200,000-row ceiling.
    let reads = 0;
    jest
      .spyOn(t.tables.learner_record_versions, 'findMany')
      .mockImplementation(() => Promise.resolve(reads++ < 401 ? batch : []));
    await expect(
      versionsInForce(t.prisma, { tenantId: t.world.tenant }, family, {}),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reads).toBe(401);
  });

  it('LR-AC-2: reads every batch of versions, not only the first', async () => {
    const t = setup();
    for (let n = 1; n <= 501; n += 1) {
      const row = await t.tables.learner_record_versions.create({
        data: {
          id: `v${String(n).padStart(4, '0')}`,
          tenant_id: t.world.tenant,
          organization_id: t.world.school,
          family,
          record_id: `r${n}`,
          student_id: t.world.learner,
          record_version: 1,
          action: 'SET',
          intent_id: `i${n}`,
        },
      });
      await t.tables.learner_record_publications.create({
        data: {
          version_id: row.id,
          tenant_id: t.world.tenant,
          published_at: new Date(0),
          intent_id: `p${n}`,
        },
      });
    }
    const rows = await versionsInForce(
      t.prisma,
      { tenantId: t.world.tenant, organizationId: t.world.school },
      family,
      {},
    );
    expect(rows).toHaveLength(501);
  });

  it.each([family, 'student-certificate'] as const)(
    'shows no %s whose content is missing',
    async (kind) => {
      const t = setup(kind);
      const first = await t.records.draft(
        t.world.tenant,
        t.drafter,
        kind,
        t.input(),
      );
      await t.publish(first.version_id);
      t.tables.learner_achievement_details.rows.length = 0;
      t.tables.learner_certificate_details.rows.length = 0;
      const read =
        kind === family
          ? t.reader.achievements(t.world.learner, t.world.tenant)
          : t.reader.certificates(t.world.learner, t.world.tenant);
      await expect(read).resolves.toMatchObject({ data: [] });
    },
  );

  it('LR-AC-2: resumes after a legacy certificate', async () => {
    const t = setup('student-certificate');
    for (const [title, day] of [
      ['Newer', '2020-02-01'],
      ['Older', '2020-01-01'],
    ]) {
      await t.prisma.student_certificates.create({
        data: {
          tenant_id: t.world.tenant,
          student_id: t.world.learner,
          certificate_type: 'old',
          title,
          issued_date: new Date(`${day}T00:00:00.000Z`),
        },
      });
    }
    const issued = await t.records.draft(
      t.world.tenant,
      t.drafter,
      'student-certificate',
      t.input(),
    );
    await t.publish(issued.version_id);
    const two = await t.reader.certificates(t.world.learner, t.world.tenant, {
      limit: 2,
    });
    const rest = await t.reader.certificates(t.world.learner, t.world.tenant, {
      cursor: two.meta.nextCursor ?? undefined,
    });
    expect(rest.data).toEqual([expect.objectContaining({ title: 'Older' })]);
  });
});
