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

/**
 * FR-003 (BP-ACADEMIC-CALENDAR-001, BP-ACADEMIC-CALENDAR-AC-001): a calendar is one
 * versioned record; overlapping terms, concurrent edits and replays leave exactly
 * one authoritative version with prior history retained.
 */
describe('FR-003 calendar versions', () => {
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

  it('refuses overlapping terms with every error listed and writes nothing', async () => {
    const prisma = prismaDouble({
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
    });
    const service = new AcademicCalendarVersionService(prisma);
    const overlapping = {
      ...draft,
      terms: [draft.terms[0], { ...draft.terms[1], starts_on: '2027-03-01' }],
    };
    await expect(
      service.createDraft(ACTOR, TENANT, SCHOOL_SCOPE, overlapping),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
        details: {
          errors: [{ code: 'TERMS_OVERLAP', term_no: 1, other_term_no: 2 }],
        },
      }),
    });
    expect(
      (prisma as any).academic_calendar_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('a replay of the same intent returns the same draft with no second write', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    const service = new AcademicCalendarVersionService(prisma);
    const view = await service.createDraft(ACTOR, TENANT, SCHOOL_SCOPE, draft);
    expect(view.id).toBe('v1');
    expect(
      (prisma as any).academic_calendar_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('the same intent with a different effect is refused', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(row({ intent_digest: '0'.repeat(64) })),
      },
    });
    const service = new AcademicCalendarVersionService(prisma);
    await expect(
      service.createDraft(ACTOR, TENANT, SCHOOL_SCOPE, draft),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_VERSION_INTENT_REUSED',
      }),
    });
  });

  it('a concurrent publish that superseded the reviewed version is stale, not silently overwritten', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(row()) // the draft being published
      .mockResolvedValueOnce({ id: 'someone-elses-v2' }); // current published under the lock
    const prisma = prismaDouble({
      academic_calendar_versions: { findFirst },
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_terms: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            {
              version_id: 'v1',
              term_no: 1,
              label: 'Term 1',
              starts_on: new Date('2027-01-06T00:00:00Z'),
              ends_on: new Date('2027-04-02T00:00:00Z'),
            },
          ]),
      },
    });
    const service = new AcademicCalendarVersionService(prisma);
    await expect(
      service.publish(ACTOR, TENANT, SCHOOL_SCOPE, 'v1', {
        intent_id: INTENT,
        supersedes_version_id: 'v0',
      }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect((prisma as any).$executeRaw).toHaveBeenCalledTimes(1); // the lock only, never the publish
  });

  it('every read and write carries the tenant and school predicates', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(row()),
      },
    });
    await new AcademicCalendarVersionService(prisma).createDraft(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      draft,
    );
    expect(
      (prisma as any).academic_calendar_versions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
  });
});
