import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import {
  ACTOR,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
} from './academic-versions-fixture.spec-helper';
import {
  PUBLISHED_AT,
  shapeDouble,
  versionRow,
} from './academic-versions-shape.spec-helper';

const MODEL = 'academic_calendar_versions';
const term = (
  versionId: string,
  term_no: number,
  from: string,
  to: string,
) => ({
  id: `0b00000${term_no}-0000-4000-8000-000000000000`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  version_id: versionId,
  term_no,
  label: `Term ${term_no}`,
  starts_on: new Date(`${from}T00:00:00Z`),
  ends_on: new Date(`${to}T00:00:00Z`),
});

/** INV-CONTRACT-023: the calendar page and validation report publish what the service returns. */
describe('INV-CONTRACT-023 academic calendar responses match their published DTOs', () => {
  it('list: a published and a draft version with terms, more pages, and an empty page', async () => {
    const published = versionRow(MODEL, 1, { version_no: 2 });
    const draft = versionRow(MODEL, 2, {
      status: 'draft',
      published_at: null,
      published_by: null,
    });
    const extra = versionRow(MODEL, 3);
    const versions = {
      findMany: jest
        .fn()
        .mockResolvedValue([])
        .mockResolvedValueOnce([published, draft, extra]),
    };
    const terms = {
      findMany: jest
        .fn()
        .mockResolvedValue([
          term(String(published.id), 1, '2027-01-06', '2027-04-02'),
          term(String(draft.id), 1, '2027-01-06', '2027-04-02'),
        ]),
    };
    const service = new AcademicCalendarVersionService(
      shapeDouble({ [MODEL]: versions, academic_calendar_terms: terms }),
    );
    const query = { academic_year_id: YEAR, limit: 2 };
    const page = await service.list(ACTOR, TENANT, SCHOOL_SCOPE, query);
    const empty = await service.list(ACTOR, TENANT, SCHOOL_SCOPE, query);
    expect(page.meta.hasMore).toBe(true);
    expect(page.data[0].published_at).toBe(PUBLISHED_AT.toISOString());
    expect(page.data[1].published_at).toBeNull();
    expect(empty.data).toEqual([]);
    const mismatches = [page, empty].flatMap((body) =>
      routeResponseMismatches(AcademicCalendarVersionController, 'list', body),
    );
    expect(mismatches).toEqual([]);
  });

  it('validation: a publishable draft and one with outside-year and overlapping terms', async () => {
    const draft = versionRow(MODEL, 4, {
      status: 'draft',
      published_at: null,
      published_by: null,
    });
    const terms = {
      findMany: jest
        .fn()
        .mockResolvedValueOnce([
          term(String(draft.id), 1, '2027-01-06', '2027-04-02'),
        ])
        .mockResolvedValueOnce([
          term(String(draft.id), 1, '2026-12-01', '2027-04-02'),
          term(String(draft.id), 2, '2027-03-01', '2027-08-06'),
        ]),
    };
    const service = new AcademicCalendarVersionService(
      shapeDouble({
        [MODEL]: { findFirst: jest.fn().mockResolvedValue(draft) },
        academic_calendar_terms: terms,
        academic_years: {
          findFirst: jest.fn().mockResolvedValue({
            start_date: new Date('2027-01-01T00:00:00Z'),
            end_date: new Date('2027-12-31T00:00:00Z'),
          }),
        },
      }),
    );
    const id = String(draft.id);
    const clean = await service.validation(ACTOR, TENANT, SCHOOL_SCOPE, id);
    const failing = await service.validation(ACTOR, TENANT, SCHOOL_SCOPE, id);
    expect(clean.errors).toEqual([]);
    expect(failing.errors.map((e) => e.code)).toEqual([
      'TERM_OUTSIDE_YEAR',
      'TERMS_OVERLAP',
    ]);
    const mismatches = [clean, failing].flatMap((body) =>
      routeResponseMismatches(
        AcademicCalendarVersionController,
        'validation',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
