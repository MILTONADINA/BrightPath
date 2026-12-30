import type { PrismaService } from '../prisma/prisma.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { lockVersionChain } from './university-structure-versions.helper';
import { universityTestContext } from './university-test-context.spec-helper';

// Semgrep invariant regressions for the university module: the default
// "today" is the tenant's calendar day (INV-TIME calendar-day rule), and the
// version-chain advisory lock runs through $executeRaw because
// pg_advisory_xact_lock returns void (INV-CONC-037).
describe('university tenant calendar day and advisory lock', () => {
  afterEach(() => jest.useRealTimers());

  it.each([
    ['Africa/Nairobi', '2026-11-19T22:30:00Z', '2026-11-20'],
    ['Atlantic/Cape_Verde', '2026-11-19T00:30:00Z', '2026-11-18'],
  ])(
    'effectiveOn with no date resolves the %s calendar day',
    async (timezone, instant, day) => {
      jest.useFakeTimers().setSystemTime(new Date(instant));
      const findMany = jest.fn().mockResolvedValue([]);
      const prisma = {
        tenants: { findUnique: jest.fn().mockResolvedValue({ timezone }) },
        tertiary_academic_period_versions: { findMany },
      } as unknown as PrismaService;
      const reads = new UniversityAcademicPeriodReadService(prisma);

      await expect(
        reads.effectiveOn(universityTestContext(), 'P1', {
          organization_id: 'org-1',
        }),
      ).rejects.toThrow();

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            effective_from: { lte: new Date(`${day}T00:00:00.000Z`) },
          }),
        }),
      );
    },
  );

  it('an explicit date is used as given, without reading the tenant timezone', async () => {
    const findUnique = jest.fn();
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      tenants: { findUnique },
      tertiary_academic_period_versions: { findMany },
    } as unknown as PrismaService;
    const reads = new UniversityAcademicPeriodReadService(prisma);

    await expect(
      reads.effectiveOn(universityTestContext(), 'P1', {
        organization_id: 'org-1',
        on: '2026-06-01',
      }),
    ).rejects.toThrow();

    expect(findUnique).not.toHaveBeenCalled();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          effective_from: { lte: new Date('2026-06-01T00:00:00.000Z') },
        }),
      }),
    );
  });

  it('takes the version-chain lock through $executeRaw, never $queryRaw', async () => {
    const $executeRaw = jest.fn().mockResolvedValue(1);
    const $queryRaw = jest.fn();
    await lockVersionChain(
      { $executeRaw, $queryRaw } as never,
      'department_versions',
      'org-1',
      'd-1',
    );

    expect($queryRaw).not.toHaveBeenCalled();
    expect($executeRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = $executeRaw.mock.calls[0] as [
      TemplateStringsArray,
      ...unknown[],
    ];
    expect(strings.join('?')).toContain('pg_advisory_xact_lock');
    expect(values).toEqual(['department_versions:org-1:d-1']);
  });
});
