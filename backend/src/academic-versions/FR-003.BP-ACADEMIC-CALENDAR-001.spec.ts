import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { RecordBoundaryCalendarDraftDto } from './dto/record-boundary-calendar.dto';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

const year = {
  start_date: new Date('2027-01-01T00:00:00Z'),
  end_date: new Date('2027-12-31T00:00:00Z'),
};
const term = (over: Record<string, unknown> = {}) => ({
  term_no: 1,
  label: 'Term 1',
  starts_on: '2027-01-06',
  ends_on: '2027-04-02',
  ...over,
});
const draftDto = (terms: unknown[] = [term()]) => ({
  intent_id: INTENT,
  academic_year_id: YEAR,
  terms,
});
const row = (over: Record<string, unknown> = {}) => ({
  id: 'v2',
  academic_year_id: YEAR,
  version_no: 2,
  status: 'draft',
  published_at: null,
  intent_id: null,
  intent_digest: null,
  publish_intent_id: null,
  ...over,
});
const storedTerm = {
  version_id: 'v2',
  term_no: 1,
  label: 'Term 1',
  starts_on: new Date('2027-01-06T00:00:00Z'),
  ends_on: new Date('2027-04-02T00:00:00Z'),
};

describe('BP-ACADEMIC-CALENDAR-001 FR-003 one versioned calendar record', () => {
  it.each([
    '2027-02-30',
    '2027-13-01',
    '2027-1-6',
    '2027-01-06T23:00:00-05:00',
    '0000-01-01',
  ])(
    'BP-ACADEMIC-CALENDAR-001 FR-003: the invalid local date %s is refused at the DTO boundary',
    async (bad) => {
      const dto = plainToInstance(
        RecordBoundaryCalendarDraftDto,
        draftDto([term({ starts_on: bad })]),
      );
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors).toHaveLength(1);
      expect(
        errors[0].children?.[0]?.children?.[0]?.constraints,
      ).toHaveProperty('isCalendarDate');
    },
  );

  it('BP-ACADEMIC-CALENDAR-001 FR-003: a real local date and a leap day are accepted', async () => {
    const dto = plainToInstance(
      RecordBoundaryCalendarDraftDto,
      draftDto([term({ starts_on: '2028-02-29', ends_on: '2028-04-02' })]),
    );
    expect(await validate(dto)).toEqual([]);
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-003: a new draft is the next version of the year, appended with its terms under tenant and school', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const created = row();
    const txVersions = {
      findFirst: jest.fn().mockResolvedValue({ version_no: 1 }),
      create: jest.fn().mockResolvedValue({ id: 'v2' }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    };
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_versions: { findFirst },
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue([storedTerm]),
      },
    });
    (prisma as any).$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work({
        academic_calendar_versions: txVersions,
        academic_calendar_terms: { createMany },
      }),
    );
    findFirst.mockResolvedValueOnce(null).mockResolvedValue(created);
    const view = await new AcademicCalendarVersionService(prisma).createDraft(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      draftDto(),
    );
    expect(txVersions.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      academic_year_id: YEAR,
      version_no: 2,
      status: 'draft',
      created_by: ACTOR,
    });
    expect(txVersions.findFirst.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        academic_year_id: YEAR,
      },
      orderBy: { version_no: 'desc' },
    });
    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_id: 'v2',
      term_no: 1,
    });
    // The prior version is never edited, superseded or removed by drafting.
    expect(txVersions.update).not.toHaveBeenCalled();
    expect(txVersions.updateMany).not.toHaveBeenCalled();
    expect(txVersions.delete).not.toHaveBeenCalled();
    expect(view).toMatchObject({ id: 'v2', version_no: 2, status: 'draft' });
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-003: two editors racing to draft the next version leave one, and the loser is told it is stale', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      { code: 'P2002', clientVersion: 'test' },
    );
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
    });
    (prisma as any).$transaction = jest.fn().mockRejectedValue(unique);
    await expect(
      new AcademicCalendarVersionService(prisma).createDraft(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        draftDto(),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-003: publication runs the guarded database function once under a serializable lock, claiming only the draft', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce({ id: 'v1' })
      .mockResolvedValue(row({ status: 'published' }));
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = prismaDouble({
      academic_calendar_versions: { findFirst, updateMany },
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue([storedTerm]),
      },
    });
    const view = await new AcademicCalendarVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v2',
      {
        intent_id: INTENT,
        supersedes_version_id: 'v1',
      },
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'v2',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'draft',
        publish_intent_id: null,
      },
      data: { publish_intent_id: INTENT, legacy_terms_written: true },
    });
    // Advisory lock, publish function, then the derived-row guard on and off.
    const statements = (prisma as any).$executeRaw.mock.calls.map(
      ([parts]: [readonly string[]]) => parts.join('?'),
    );
    expect(statements).toHaveLength(4);
    expect(
      statements.filter((sql: string) =>
        sql.includes('public.academic_calendar_publish('),
      ),
    ).toHaveLength(1);
    expect((prisma as any).$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
    expect(view.status).toBe('published');
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-003: a database refusal to edit a published version in place becomes a typed immutable refusal', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(row())
          .mockResolvedValueOnce(null),
      },
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue([storedTerm]),
      },
    });
    (prisma as any).$executeRaw = jest
      .fn()
      .mockResolvedValueOnce(1)
      .mockRejectedValueOnce(
        new Error('ERROR: academic.calendar_published_immutable'),
      );
    await expect(
      new AcademicCalendarVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'v2',
        { intent_id: INTENT },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_IMMUTABLE' }),
    });
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-003: a replayed publish intent returns the same version without a second publication', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            row({ status: 'published', publish_intent_id: INTENT }),
          ),
      },
      academic_calendar_terms: {
        findMany: jest.fn().mockResolvedValue([storedTerm]),
      },
    });
    const view = await new AcademicCalendarVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v2',
      { intent_id: INTENT },
    );
    expect(view.id).toBe('v2');
    expect((prisma as any).$transaction).not.toHaveBeenCalled();
  });
});
