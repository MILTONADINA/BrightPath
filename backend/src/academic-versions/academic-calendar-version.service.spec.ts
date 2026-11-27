import { Prisma } from '@prisma/client';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

const draft = {
  intent_id: INTENT,
  academic_year_id: YEAR,
  terms: [
    {
      term_no: 1,
      label: 'Term 1',
      starts_on: '2027-01-06',
      ends_on: '2027-04-02',
    },
    {
      term_no: 2,
      label: 'Term 2',
      starts_on: '2027-04-26',
      ends_on: '2027-08-06',
    },
  ],
};
const year = {
  start_date: new Date('2027-01-01T00:00:00Z'),
  end_date: new Date('2027-12-31T00:00:00Z'),
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  academic_year_id: YEAR,
  version_no: 1,
  status: 'draft',
  published_at: null,
  intent_id: INTENT,
  intent_digest: academicIntentDigest(draft),
  publish_intent_id: null,
  ...over,
});
const termRows = [
  {
    version_id: 'v1',
    term_no: 1,
    label: 'Term 1',
    starts_on: new Date('2027-01-06T00:00:00Z'),
    ends_on: new Date('2027-04-02T00:00:00Z'),
  },
];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const m = (p: unknown, model: string): any => (p as any)[model];

describe('AcademicCalendarVersionService.createDraft', () => {
  it('numbers the draft after the latest version and writes its terms, tenant and school scoped', async () => {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null) // byIntent: no replay
        .mockResolvedValueOnce({ version_no: 4 }) // latest inside the transaction
        .mockResolvedValueOnce(row({ id: 'v1', version_no: 5 })), // mustLoad
      create: jest.fn().mockResolvedValue({ id: 'v1' }),
    };
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: versions,
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue(termRows),
      },
    });
    const out = await new AcademicCalendarVersionService(prisma).createDraft(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      draft,
    );
    expect(versions.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          academic_year_id: YEAR,
        },
      }),
    );
    expect(versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        academic_year_id: YEAR,
        version_no: 5,
        status: 'draft',
        created_by: ACTOR,
        intent_id: INTENT,
        intent_digest: academicIntentDigest(draft),
      }),
      select: { id: true },
    });
    const created = m(prisma, 'academic_calendar_terms').createMany.mock
      .calls[0][0].data;
    expect(created).toHaveLength(2);
    expect(created[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_id: 'v1',
      term_no: 1,
    });
    expect(out.id).toBe('v1');
    expect(out.terms[0]).toEqual({
      term_no: 1,
      label: 'Term 1',
      starts_on: '2027-01-06',
      ends_on: '2027-04-02',
    });
  });

  it('starts at version 1 when no version exists', async () => {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(row()),
      create: jest.fn().mockResolvedValue({ id: 'v1' }),
    };
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: versions,
    });
    await new AcademicCalendarVersionService(prisma).createDraft(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      draft,
    );
    expect(versions.create.mock.calls[0][0].data.version_no).toBe(1);
  });

  it('returns the winner when a concurrent draft with the same intent committed first', async () => {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null) // no replay yet
        .mockResolvedValueOnce(null) // latest
        .mockResolvedValueOnce(row({ id: 'winner' })), // byIntent after the failure
      create: jest
        .fn()
        .mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 't',
          }),
        ),
    };
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: versions,
    });
    const out = await new AcademicCalendarVersionService(prisma).createDraft(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      draft,
    );
    expect(out.id).toBe('winner');
  });

  it('answers stale when the unique violation is not explained by the intent', async () => {
    const versions = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 't',
          }),
        ),
    };
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: versions,
    });
    await expect(
      new AcademicCalendarVersionService(prisma).createDraft(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        draft,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });

  it('refuses an unknown academic year before any write', async () => {
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      new AcademicCalendarVersionService(prisma).createDraft(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        draft,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(m(prisma, 'academic_years').findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: YEAR, tenant_id: TENANT } }),
    );
    expect(
      m(prisma, 'academic_calendar_versions').create,
    ).not.toHaveBeenCalled();
  });
});

describe('AcademicCalendarVersionService.validation', () => {
  it('lists the draft errors against the academic year bounds', async () => {
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue([
          {
            ...termRows[0],
            starts_on: new Date('2026-12-01T00:00:00Z'),
          },
        ]),
      },
    });
    const out = await new AcademicCalendarVersionService(prisma).validation(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v1',
    );
    expect(out).toMatchObject({ id: 'v1', status: 'draft' });
    expect(out.errors.length).toBeGreaterThan(0);
  });

  it('answers not found for a version at another school or tenant', async () => {
    const prisma = prismaDouble();
    await expect(
      new AcademicCalendarVersionService(prisma).validation(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'nope',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(
      m(prisma, 'academic_calendar_versions').findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'nope', tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
  });
});

describe('AcademicCalendarVersionService.publish', () => {
  it('returns the stored view for a replayed publish intent without writing', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            row({ status: 'published', publish_intent_id: 'p-1' }),
          ),
      },
    });
    const out = await new AcademicCalendarVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v1',
      { intent_id: 'p-1' },
    );
    expect(out.status).toBe('published');
    expect(m(prisma, '$executeRaw')).not.toHaveBeenCalled();
  });

  it('refuses to publish an invalid draft before the transaction', async () => {
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    await expect(
      new AcademicCalendarVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'v1',
        {
          intent_id: 'p-2',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
      }),
    });
    expect(m(prisma, '$transaction')).not.toHaveBeenCalled();
  });

  it('publishes a valid draft naming the reviewed predecessor and reloads it', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(row()) // mustLoad before
      .mockResolvedValueOnce({ id: 'old' }) // current published inside the transaction
      .mockResolvedValueOnce(
        row({ status: 'published', publish_intent_id: 'p-3' }),
      ); // reload
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: { findFirst, updateMany },
      academic_calendar_terms: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            termRows[0],
            {
              ...termRows[0],
              term_no: 2,
              label: 'Term 2',
              starts_on: new Date('2027-04-26T00:00:00Z'),
              ends_on: new Date('2027-08-06T00:00:00Z'),
            },
          ]),
      },
    });
    const out = await new AcademicCalendarVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v1',
      { intent_id: 'p-3', supersedes_version_id: 'old' },
    );
    expect(out.status).toBe('published');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'v1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'draft',
        }),
        data: { publish_intent_id: 'p-3' },
      }),
    );
  });

  it('is stale when the reviewed predecessor is no longer the published version', async () => {
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(row())
          .mockResolvedValueOnce({ id: 'someone-elses' }),
      },
      academic_calendar_terms: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            termRows[0],
            {
              ...termRows[0],
              term_no: 2,
              label: 'Term 2',
              starts_on: new Date('2027-04-26T00:00:00Z'),
              ends_on: new Date('2027-08-06T00:00:00Z'),
            },
          ]),
      },
    });
    await expect(
      new AcademicCalendarVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'v1',
        {
          intent_id: 'p-4',
          supersedes_version_id: 'old',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });
});

describe('AcademicCalendarVersionService.list', () => {
  it('pages the version history of one year at the caller school', async () => {
    const versions = {
      findMany: jest
        .fn()
        .mockResolvedValue([row({ id: 'v3' }), row({ id: 'v2' })]),
    };
    const prisma = prismaDouble({ academic_calendar_versions: versions });
    const out = await new AcademicCalendarVersionService(prisma).list(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      {
        academic_year_id: YEAR,
        limit: 1,
        before_version_no: 9,
      },
    );
    expect(out.meta).toEqual({ limit: 1, hasMore: true });
    expect(out.data).toHaveLength(1);
    expect(versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          academic_year_id: YEAR,
          version_no: { lt: 9 },
        },
        take: 2,
      }),
    );
  });
});
