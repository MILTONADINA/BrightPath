import {
  approveAll,
  AT,
  DRAFTER,
  HOME,
  LEARNER_USER,
  R,
  record,
  startRecordsDatabase,
  uuid,
} from './competency/tvet-governed-records.spec-helper';
import { refusingProducerApprovers } from './competency/tvet-producer-governance.helper';
import { reviewProducerRequest } from './competency/tvet-producer-submission.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { listTvetPlacements } from './tvet-placement-list.helper';

jest.setTimeout(120000);

describe('J085 governed placement records (feature 92 FR-018, FR-019)', () => {
  const db = startRecordsDatabase();
  afterAll(() => db.close());

  const legacy = {
    id: uuid(95),
    status: 'ongoing',
    start_date: new Date('2026-02-01'),
  };
  let findMany: jest.Mock;
  beforeEach(async () => {
    await db.reset();
    findMany = jest.fn().mockResolvedValue([legacy]);
  });

  const list = (
    scope?: string[],
    extra: { status?: string; after?: string; limit?: number; at?: Date } = {},
  ) =>
    listTvetPlacements(
      {
        ...db.prisma,
        attachment_placements: { findMany },
      } as unknown as PrismaService,
      HOME.tenantId,
      extra.status,
      { limit: extra.limit, after: extra.after },
      scope
        ? {
            organizationScope: {
              tenantWide: false,
              organizationIds: scope,
            },
          }
        : undefined,
      extra.at ?? AT,
    );
  const ids = async (...args: Parameters<typeof list>) =>
    (await list(...args)).data.map((row) => row.id);
  const legacyWhere = () => findMany.mock.calls.at(-1)?.[0].where;
  const versions = () =>
    db.rows(
      'SELECT * FROM public.tvet_placement_record_versions ORDER BY version_no',
    );
  const review = (submissionId: string, actorId = HOME.actorId) =>
    reviewProducerRequest(
      db.store,
      db.as(actorId),
      {
        intentId: uuid(90),
        submissionId,
        decision: 'approve',
        reason: 'Checked',
        evidenceRef: 'review-evidence',
      },
      approveAll,
    );

  it('AC2: a draft changes nothing; publication appends one version', async () => {
    await db.submit(record());
    expect(await versions()).toEqual([]);
    expect(await ids()).toEqual([legacy.id]);
    expect(legacyWhere()).toEqual({ tenant_id: HOME.tenantId });

    await review(uuid(70));
    await review(uuid(70));

    expect(await versions()).toEqual([
      expect.objectContaining({
        attachment_id: R.attachment,
        partner_id: R.partner,
        version_no: 1,
        withdrawn: false,
        published_by: HOME.actorId,
      }),
    ]);
  });

  it('AC2: the default port refuses with the invite-and-name code, for a one-person school too', async () => {
    await db.submit(record());
    for (const actorId of [HOME.actorId, DRAFTER])
      await expect(
        reviewProducerRequest(
          db.store,
          db.as(actorId),
          {
            intentId: uuid(80),
            submissionId: uuid(70),
            decision: 'approve',
            reason: 'Checked',
            evidenceRef: 'review-evidence',
          },
          refusingProducerApprovers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
    expect(await versions()).toEqual([]);
  });

  it('AC2: the learner concerned can neither draft nor publish; a contradicting site partner and a stale base are refused', async () => {
    const own = record();
    own.input.authorId = LEARNER_USER;
    await expect(db.submit(own)).rejects.toMatchObject({
      response: { code: 'PLACEMENT.RECORD.SUBJECT_REFUSED' },
    });
    await db.submit(record());
    await expect(review(uuid(70), LEARNER_USER)).rejects.toMatchObject({
      response: { code: 'PLACEMENT.RECORD.SUBJECT_REFUSED' },
    });
    await expect(
      db.publish(record(uuid(71), { baseVersion: 3 }), uuid(81)),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
    await db.send(
      `UPDATE public.industry_attachments SET site_partner_id='${uuid(99)}' WHERE true`,
    );
    await expect(db.publish(record(uuid(72)), uuid(82))).rejects.toMatchObject({
      response: { code: 'PLACEMENT.RECORD.PARTNER_MISMATCH' },
    });
    expect(await versions()).toEqual([]);
  });

  it('AC3: a school with a version in force is listed from the attachment and its legacy rows are left out', async () => {
    await db.publish(record(), uuid(80));
    findMany.mockResolvedValue([]);

    const page = await list();

    expect(page.data).toEqual([
      expect.objectContaining({
        id: R.attachment,
        status: 'approved',
        students: { id: R.student, first_name: 'Test', last_name: 'Learner' },
        industry_partners: { id: R.partner, company_name: 'Partner' },
      }),
    ]);
    expect(legacyWhere()).toEqual({
      tenant_id: HOME.tenantId,
      AND: [
        {
          students: { organization_id: { notIn: [HOME.organizationId] } },
        },
      ],
    });
    expect(await ids(undefined, { status: 'completed' })).toEqual([]);
    expect(await ids(undefined, { status: 'approved' })).toEqual([
      R.attachment,
    ]);
  });

  it('AC3: a future, expired or draft version is not in force, and a withdrawn record does not come back', async () => {
    await db.publish(
      record(uuid(70), { from: '2026-07-01T00:00:00Z' }),
      uuid(80),
    );
    expect(await ids()).toEqual([legacy.id]);
    await db.send('DELETE FROM public.tvet_placement_record_versions');

    await db.publish(
      record(uuid(71), { until: '2026-05-01T00:00:00Z' }),
      uuid(81),
    );
    expect(await ids()).toEqual([legacy.id]);
    expect(
      await ids(undefined, { at: new Date('2026-04-01T00:00:00Z') }),
    ).toEqual([R.attachment, legacy.id]);

    findMany.mockResolvedValue([]);
    await db.publish(record(uuid(72), { baseVersion: 1 }), uuid(82));
    await db.submit(record(uuid(73), { baseVersion: 2, withdrawn: true }));
    expect(await ids()).toEqual([R.attachment]);
    await db.publish(
      record(uuid(74), { baseVersion: 2, withdrawn: true }),
      uuid(83),
    );
    expect(await ids()).toEqual([]);
    expect(legacyWhere().AND).toHaveLength(1);
  });

  it('AC3/AC5: both sources page together by start date without a gap, at most 100', async () => {
    await db.publish(record(), uuid(80));

    const first = await list(undefined, { limit: 1 });
    expect(first.data.map((row) => row.id)).toEqual([R.attachment]);
    expect(first.meta.hasMore).toBe(true);
    expect(
      await ids(undefined, { limit: 1, after: first.meta.nextCursor! }),
    ).toEqual([legacy.id]);
    await expect(list(undefined, { limit: 101 })).rejects.toThrow(
      'between 1 and 100',
    );
  });

  it.each([
    ['another tenant', { tenant_id: uuid(91) }],
    ['another school', { organization_id: uuid(92) }],
  ])(
    'AC4: a version of %s neither governs nor lists the home school',
    async (_label, foreign) => {
      await db.insert('tvet_placement_record_versions', {
        ...db.at(HOME),
        ...foreign,
        attachment_id: R.attachment,
        partner_id: R.partner,
        version_no: 1,
        withdrawn: false,
        effective_from: '2026-01-01T00:00:00Z',
      });
      expect(await ids([HOME.organizationId])).toEqual([legacy.id]);
      expect(legacyWhere()).not.toHaveProperty('AND');
      // Nor does its version number count as the home stream's base.
      await db.publish(record(), uuid(80));
      expect(await ids([HOME.organizationId])).toEqual([
        R.attachment,
        legacy.id,
      ]);
    },
  );

  it('AC4: an attachment that belongs wholly to another tenant is neither published nor listed', async () => {
    await db.publish(record(), uuid(80));
    await db.submit(record(uuid(71), { baseVersion: 1 }));
    for (const name of [
      'industry_attachments',
      'students',
      'student_program_enrollments',
      'programs',
      'industry_partners',
    ])
      await db.send(
        `UPDATE public.${name} SET tenant_id='${uuid(91)}' WHERE true`,
      );
    findMany.mockResolvedValue([]);

    expect(await ids()).toEqual([]);
    await expect(review(uuid(71))).rejects.toMatchObject({
      response: { code: 'PLACEMENT.RECORD.SOURCE_REQUIRED' },
    });
  });

  it('AC4: a caller scoped to one school sees only the records of that school', async () => {
    const other = { tenant_id: HOME.tenantId, organization_id: uuid(92) };
    await db.insert('programs', { id: uuid(93), ...other });
    await db.insert('students', {
      id: uuid(94),
      ...other,
      first_name: 'Other',
      last_name: 'School',
    });
    await db.insert('student_program_enrollments', {
      id: uuid(96),
      tenant_id: HOME.tenantId,
      student_id: uuid(94),
      program_id: uuid(93),
    });
    await db.insert('industry_attachments', {
      id: uuid(97),
      tenant_id: HOME.tenantId,
      student_id: uuid(94),
      enrollment_id: uuid(96),
      status: 'approved',
      start_date: '2026-03-01',
      end_date: '2026-05-01',
    });
    await db.insert('tvet_placement_record_versions', {
      ...other,
      attachment_id: uuid(97),
      partner_id: R.partner,
      version_no: 1,
      withdrawn: false,
      effective_from: '2026-01-01T00:00:00Z',
    });
    await db.publish(record(), uuid(80));
    findMany.mockResolvedValue([]);

    expect(await ids([HOME.organizationId])).toEqual([R.attachment]);
    expect((await ids()).sort()).toEqual([R.attachment, uuid(97)].sort());
  });

  it.each([
    ['industry_attachments', 'tenant_id', uuid(91)],
    ['students', 'tenant_id', uuid(91)],
    ['students', 'organization_id', uuid(92)],
    ['student_program_enrollments', 'tenant_id', uuid(91)],
    ['student_program_enrollments', 'student_id', uuid(98)],
    ['programs', 'tenant_id', uuid(91)],
    ['programs', 'organization_id', uuid(92)],
    ['industry_partners', 'tenant_id', uuid(91)],
  ])(
    'AC4: a %s row with a foreign %s is neither published nor listed',
    async (name, column, value) => {
      const move = () =>
        db.send(`UPDATE public.${name} SET ${column}='${value}' WHERE true`);
      await db.publish(record(), uuid(80));
      await db.submit(record(uuid(71), { baseVersion: 1 }));
      await move();
      findMany.mockResolvedValue([]);
      expect(await ids()).toEqual([]);
      await expect(review(uuid(71))).rejects.toMatchObject({
        response: { code: 'PLACEMENT.RECORD.SOURCE_REQUIRED' },
      });
    },
  );
});
