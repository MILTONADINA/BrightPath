import type { Prisma } from '@prisma/client';
import { UniversityTertiaryRegistrationService } from './university-registration-commit.service';
import { lecturerFacts } from './university-offering-publication.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import type { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';

/*
 * INV-TRUTH-004 — a by-unique-id read is bounded by exactly the number of ids
 * requested: never an arbitrary constant that could drop requested rows, never
 * unbounded. Each test spies the Prisma delegate and asserts the exact `take`.
 */

type Spies = Record<string, jest.Mock>;

/** A tx double whose every unconfigured delegate method answers "nothing". */
function txDouble(overrides: Record<string, Record<string, jest.Mock>>) {
  const spies: Record<string, Spies> = {};
  const tx = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === '$queryRaw') return jest.fn().mockResolvedValue([]);
        spies[name] ??= {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
          count: jest.fn().mockResolvedValue(0),
          groupBy: jest.fn().mockResolvedValue([]),
          ...(overrides[name] ?? {}),
        };
        return spies[name];
      },
    },
  );
  return { tx: tx as unknown as Prisma.TransactionClient, spies };
}

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };
const ids = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);

describe('university-offering-publication.helper:lecturerFacts staff-by-ids take', () => {
  const run = async (lecturerIds: string[]) => {
    const { tx, spies } = txDouble({
      tertiary_workload_rule_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version: 1,
          max_courses: 5,
          max_credit_hundredths: 100_000,
        }),
      },
      staff: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            lecturerIds.map((id) => ({ id, employment_status: 'active' })),
          ),
      },
    });
    const facts = await lecturerFacts(
      tx,
      leaf,
      {
        lecturer_ids: lecturerIds,
        programme_key: 'BSC-CS',
        offering_id: 'offering-1',
      } as unknown as PublishOfferingDto,
      { creditHundredths: 300, contactHundredths: 300 } as never,
      new Date('2026-11-18T00:00:00Z'),
    );
    return { facts, staffFindMany: spies.staff.findMany };
  };

  it.each([1, 3, 7])(
    'reads staff with take equal to the %i requested ids',
    async (n) => {
      const lecturerIds = ids(n, 'staff');
      const { facts, staffFindMany } = await run(lecturerIds);
      expect(staffFindMany).toHaveBeenCalledTimes(1);
      const args = staffFindMany.mock.calls[0][0];
      expect(args.take).toBe(n);
      expect(args.where).toEqual({ ...leaf, id: { in: lecturerIds } });
      // every requested lecturer is decided: none is dropped by the bound
      expect(facts.map((f) => f.id)).toEqual(lecturerIds);
    },
  );

  it('does not read staff at all for an empty lecturer list', async () => {
    const { tx, spies } = txDouble({});
    const facts = await lecturerFacts(
      tx,
      leaf,
      { lecturer_ids: [] } as unknown as PublishOfferingDto,
      {} as never,
      new Date(),
    );
    expect(facts).toEqual([]);
    expect(spies.staff).toBeUndefined();
  });
});

describe('university-registration-commit.service:commitInTransaction course-offerings-by-id take', () => {
  const context = {
    tenantId: TENANT,
    userId: 'user-1',
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as unknown as UniversityAuthorizationContext;

  const run = async (offeringIds: string[]) => {
    const offeringsFindMany = jest.fn().mockResolvedValue([]);
    const { tx } = txDouble({
      course_offerings: { findMany: offeringsFindMany },
    });
    const service = new UniversityTertiaryRegistrationService({} as never);
    await expect(
      service.commitInTransaction(tx, context, {
        intent_id: 'intent-1',
        student_id: 'student-1',
        academic_year_id: 'year-1',
        semester: 1,
        base_version: 0,
        offering_ids: offeringIds,
        all_or_none: true,
      } as unknown as CommitTertiaryRegistrationDto),
    ).rejects.toMatchObject({
      response: { code: 'REGISTRATION_OFFERING_NOT_FOUND' },
    });
    return offeringsFindMany;
  };

  it.each([1, 4, 9])(
    'reads course_offerings with take equal to the %i requested ids',
    async (n) => {
      const offeringIds = ids(n, 'offering');
      const findMany = await run(offeringIds);
      expect(findMany).toHaveBeenCalledTimes(1);
      const args = findMany.mock.calls[0][0];
      expect(args.take).toBe(n);
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where.id).toEqual({ in: [...offeringIds].sort() });
    },
  );
});
