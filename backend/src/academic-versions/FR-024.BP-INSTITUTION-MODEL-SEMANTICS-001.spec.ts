import {
  assertSchoolInstitutionModel,
  isSchoolInstitutionLevel,
} from './academic-institution-model.helper';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  ACTOR,
  INTENT,
  OTHER_TENANT,
  SCHOOL,
  SCHOOL_SCOPE,
  SIBLING_SCHOOL,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

type SchoolRow = {
  tenant_id: string;
  organization_id: string;
  level: string | null;
};

/** A schools double that answers only for the exact tenant + leaf predicate. */
function schoolsByLeaf(rows: SchoolRow[]) {
  return {
    findFirst: jest.fn(
      ({
        where,
      }: {
        where: { tenant_id?: string; organization_id?: string };
      }) => {
        const row = rows.find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id,
        );
        return Promise.resolve(row ? { level: row.level } : null);
      },
    ),
  };
}

const COHORT = {
  intent_id: INTENT,
  calendar_version_id: 'p',
  name: 'Year 1',
  level_code: 'Y1',
  capacity: 100,
};

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024 tertiary and TVET models are never coerced into a school class membership', () => {
  it.each(['tvet', 'tertiary', 'university', 'postgraduate'])(
    'BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: a %s school leaf is refused as UNAVAILABLE for a class membership and nothing is written',
    async (level) => {
      expect(isSchoolInstitutionLevel(level)).toBe(false);
      const prisma = prismaDouble({
        schools: schoolsByLeaf([
          { tenant_id: TENANT, organization_id: SCHOOL, level },
        ]),
      });
      await expect(
        assertSchoolInstitutionModel(
          prisma,
          TENANT,
          SCHOOL,
          'CLASS_MEMBERSHIP_CREATE',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
          details: expect.objectContaining({
            outcome: 'UNAVAILABLE',
            operation: 'CLASS_MEMBERSHIP_CREATE',
            institution_level: level,
          }),
        }),
      });
      const create = jest.fn();
      const blocked = prismaDouble({
        schools: schoolsByLeaf([
          { tenant_id: TENANT, organization_id: SCHOOL, level },
        ]),
        academic_cohort_versions: { create },
      });
      await expect(
        new AcademicCohortVersionService(blocked).publish(
          ACTOR,
          TENANT,
          SCHOOL_SCOPE,
          COHORT,
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
        }),
      });
      expect(create).not.toHaveBeenCalled();
    },
  );

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: an unknown institution yields an explicit unavailable outcome while a school type passes', async () => {
    const unknown = prismaDouble({
      schools: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertSchoolInstitutionModel(
        unknown,
        TENANT,
        SCHOOL,
        'CLASS_MEMBERSHIP_CREATE',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: expect.objectContaining({
          outcome: 'UNAVAILABLE',
          institution_level: null,
        }),
      }),
    });
    await expect(
      assertSchoolInstitutionModel(
        prismaDouble(),
        TENANT,
        SCHOOL,
        'CLASS_MEMBERSHIP_CREATE',
      ),
    ).resolves.not.toThrow();
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: a secondary school leaf is admitted, read from schools.level under the tenant + leaf predicate', async () => {
    const schools = schoolsByLeaf([
      { tenant_id: TENANT, organization_id: SCHOOL, level: 'secondary' },
    ]);
    const prisma = prismaDouble({ schools });
    await expect(
      assertSchoolInstitutionModel(
        prisma,
        TENANT,
        SCHOOL,
        'ACADEMIC_COHORT_PUBLISH',
      ),
    ).resolves.toBeUndefined();
    expect(schools.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, organization_id: SCHOOL },
      select: { level: true },
    });
  });

  it.each<[string, SchoolRow[]]>([
    [
      'a null schools.level',
      [{ tenant_id: TENANT, organization_id: SCHOOL, level: null }],
    ],
    ['a missing school profile', []],
    [
      'an unknown level',
      [{ tenant_id: TENANT, organization_id: SCHOOL, level: 'grammar' }],
    ],
    [
      "the tenant-type value 'k12'",
      [{ tenant_id: TENANT, organization_id: SCHOOL, level: 'k12' }],
    ],
    [
      "the setup value 'standalone'",
      [{ tenant_id: TENANT, organization_id: SCHOOL, level: 'standalone' }],
    ],
    [
      'a case variant of a level',
      [{ tenant_id: TENANT, organization_id: SCHOOL, level: 'Secondary' }],
    ],
  ])(
    'BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: %s fails closed with an explicit UNAVAILABLE outcome',
    async (_label, rows) => {
      const prisma = prismaDouble({ schools: schoolsByLeaf(rows) });
      const stored = rows[0]?.level ?? null;
      await expect(
        assertSchoolInstitutionModel(
          prisma,
          TENANT,
          SCHOOL,
          'CLASS_MEMBERSHIP_CREATE',
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
          details: expect.objectContaining({
            outcome: 'UNAVAILABLE',
            institution_level: stored,
          }),
        }),
      });
    },
  );

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: a sibling school or another tenant never lends its level to the request school', async () => {
    // The request school is tertiary; a sibling leaf and a same-id leaf in another tenant are secondary.
    const prisma = prismaDouble({
      schools: schoolsByLeaf([
        {
          tenant_id: TENANT,
          organization_id: SIBLING_SCHOOL,
          level: 'secondary',
        },
        {
          tenant_id: OTHER_TENANT,
          organization_id: SCHOOL,
          level: 'secondary',
        },
        { tenant_id: TENANT, organization_id: SCHOOL, level: 'tertiary' },
      ]),
    });
    await expect(
      assertSchoolInstitutionModel(
        prisma,
        TENANT,
        SCHOOL,
        'ACADEMIC_COHORT_SUPERSEDE',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: expect.objectContaining({ institution_level: 'tertiary' }),
      }),
    });
    // A leaf with no profile of its own in this tenant is refused even though siblings exist.
    const orphan = prismaDouble({
      schools: schoolsByLeaf([
        {
          tenant_id: TENANT,
          organization_id: SIBLING_SCHOOL,
          level: 'secondary',
        },
        {
          tenant_id: OTHER_TENANT,
          organization_id: SCHOOL,
          level: 'secondary',
        },
      ]),
    });
    await expect(
      assertSchoolInstitutionModel(
        orphan,
        TENANT,
        SCHOOL,
        'ACADEMIC_COHORT_SUPERSEDE',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        details: expect.objectContaining({
          outcome: 'UNAVAILABLE',
          institution_level: null,
        }),
      }),
    });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 FR-024: the calendar draft checks the guard-attached school leaf and ignores tenants.type', async () => {
    const tenantsFindUnique = jest
      .fn()
      .mockResolvedValue({ type: 'secondary' });
    const schools = schoolsByLeaf([
      { tenant_id: TENANT, organization_id: SCHOOL, level: 'tvet' },
    ]);
    const transaction = jest.fn();
    const prisma = prismaDouble({
      tenants: { findUnique: tenantsFindUnique },
      schools,
    });
    Object.assign(prisma, { $transaction: transaction });
    await expect(
      new AcademicCalendarVersionService(prisma).createDraft(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        {
          intent_id: INTENT,
          academic_year_id: YEAR,
          terms: [
            {
              term_no: 1,
              label: 'Term 1',
              starts_on: '2027-01-06',
              ends_on: '2027-04-02',
            },
          ],
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
        details: expect.objectContaining({
          operation: 'ACADEMIC_CALENDAR_DRAFT',
          institution_level: 'tvet',
        }),
      }),
    });
    expect(schools.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
    expect(tenantsFindUnique).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });
});
