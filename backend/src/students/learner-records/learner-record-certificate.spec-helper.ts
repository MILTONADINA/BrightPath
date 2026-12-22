import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../../prisma/prisma.service';
import { DefaultLearnerRecordAuthority } from './learner-record-authority.port';
import {
  learnerRecordKit,
  type LearnerWorld,
} from './learner-record-world.spec-helper';
import type { LearnerRecordDraft } from './learner-record.types';
import { LearnerRecordsService } from './learner-records.service';

/** J099 scenarios, run in memory and on PostgreSQL. */
export function certificateScenarios(
  setup: () => Promise<{ prisma: PrismaService; world: LearnerWorld }>,
) {
  const family = 'student-certificate';
  const start = async () => {
    const { prisma, world } = await setup();
    const kit = learnerRecordKit(prisma, world, family);
    const statement = (
      title: string,
      extra: Partial<LearnerRecordDraft> = {},
    ): LearnerRecordDraft => ({
      intent_id: randomUUID(),
      student_id: world.learner,
      certificate: {
        certificate_type: 'leaving',
        title,
        valid_until: '2030-12-31',
      },
      ...extra,
    });
    const draft = (input: LearnerRecordDraft) =>
      kit.records.draft(world.tenant, kit.drafter, family, input);
    const read = async (page = {}) =>
      kit.reader.certificates(world.learner, world.tenant, page);
    return { prisma, world, ...kit, statement, draft, read };
  };

  it('LR-AC-1 FR-015: a certificate is issued only by publication and carries its version', async () => {
    const t = await start();
    const first = await t.draft(t.statement('Leaving certificate'));
    await expect(t.read()).resolves.toMatchObject({ data: [] });
    await expect(t.publish(first.version_id, t.drafter)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.PUBLISH.SELF' },
    });
    await t.publish(first.version_id);
    const page = await t.read();
    expect(page.data).toEqual([
      expect.objectContaining({
        id: first.record_id,
        title: 'Leaving certificate',
        issued_by: t.approver,
        source_version: 1,
        source_version_id: first.version_id,
        certificate_number: null,
        certificate_url: null,
        verification_code: null,
        metadata: null,
        valid_until: new Date('2030-12-31T00:00:00.000Z'),
      }),
    ]);
    const issued = (page.data[0] as { issued_date: Date }).issued_date;
    // The school's calendar day of publication (Africa/Nairobi), not an input.
    expect(issued.toISOString().slice(0, 10)).toBe(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Nairobi',
      }).format(new Date()),
    );
  });

  it('LR-AC-2 FR-015: a revocation is a new version that supersedes', async () => {
    const t = await start();
    const first = await t.draft(t.statement('Merit'));
    await t.publish(first.version_id);
    const revoke = await t.draft({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      record_id: first.record_id,
      base_version: 1,
      action: 'REVOKE',
      reason: 'Issued in error',
      certificate: { certificate_type: 'ignored', title: 'ignored' },
    });
    await expect(t.read()).resolves.toMatchObject({
      data: [{ title: 'Merit' }],
    });
    await t.publish(revoke.version_id);
    await expect(t.read()).resolves.toMatchObject({ data: [] });
    const held = await t.lists.list(t.world.tenant, t.approver, family, {
      school_id: t.world.school,
    });
    expect(held.data.map((row) => [row.version, row.content === null])).toEqual(
      expect.arrayContaining([
        [1, false],
        [2, true],
      ]),
    );
  });

  it('LR-AC-2: legacy certificates page with issued ones', async () => {
    const t = await start();
    await t.prisma.student_certificates.create({
      data: {
        tenant_id: t.world.tenant,
        student_id: t.world.learner,
        certificate_type: 'old',
        title: 'Legacy',
        issued_date: new Date('2020-01-01T00:00:00.000Z'),
      },
    });
    await t.publish((await t.draft(t.statement('Issued'))).version_id);
    const one = await t.read({ limit: 1 });
    expect(one.data).toEqual([expect.objectContaining({ title: 'Issued' })]);
    const two = await t.read({
      limit: 1,
      cursor: one.meta.nextCursor ?? undefined,
    });
    expect(two.data).toEqual([expect.objectContaining({ title: 'Legacy' })]);
    expect(two.meta).toMatchObject({ total: 2, hasMore: false });
  });

  it('FR-012: no existing capability drafts a certificate', async () => {
    const t = await start();
    const records = new LearnerRecordsService(
      t.prisma,
      new DefaultLearnerRecordAuthority({
        grantedOrganizationId: () => Promise.resolve(t.world.school),
      }),
    );
    await expect(
      records.draft(t.world.tenant, t.drafter, family, t.statement('X')),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.AUTHORITY.NOT_GRANTED' },
    });
  });
}
