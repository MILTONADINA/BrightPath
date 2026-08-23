import { ForbiddenException } from '@nestjs/common';
import { assertHodOwnsSubject } from './hod-department-guard';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-SEC-003 — the ADMIT branch of an authorization guard needs a test that
 * observes the allow, not only the denials.
 *
 * `assertHodOwnsSubject`'s only unconditional admit — the early return for a
 * caller who is not department-bound — was executed by no test at all (71 calls,
 * 0 taken). It is genuinely reachable in production: two call sites gate on
 * merely HOLDING an HOD role, not on being non-privileged
 * (rubrics-scoring-write.helper.ts and assessment-read.helper.ts), so a
 * principal/admin who ALSO holds `hod` arrives here. Breaking the admit refuses
 * rubric scoring with "This action requires an active department headship" and
 * silently empties that caller's assessment read scope (the reader swallows
 * ForbiddenException), with no test failing.
 */
describe('assertHodOwnsSubject — non-department-bound admit', () => {
  function mockPrisma() {
    return {
      tenants: { findUnique: jest.fn() },
      hod_assignments: { findMany: jest.fn() },
      staff: { findFirst: jest.fn() },
      departments: { findMany: jest.fn() },
      staff_subject_assignments: { findMany: jest.fn() },
      staff_departments: { findMany: jest.fn() },
      trade_departments: { findMany: jest.fn() },
    } as unknown as PrismaService;
  }

  const base = { userId: 'u-1', tenantId: 't-1', subjectId: 'subj-1' };

  it.each([
    ['hod + principal', ['hod', 'principal']],
    ['hod + admin', ['hod', 'admin']],
    ['hod_tvet + owner', ['hod_tvet', 'owner']],
    ['principal only', ['principal']],
    ['teacher only (RolesGuard already gated the route)', ['teacher']],
    ['no roles at all', []],
  ])('admits %s without a headship lookup', async (_label, roles) => {
    const prisma = mockPrisma();

    await expect(
      assertHodOwnsSubject(prisma, { ...base, roles }),
    ).resolves.toBeUndefined();

    // The admit is unconditional: no headship is resolved, so a caller with no
    // hod_assignments row is NOT refused.
    expect(prisma.hod_assignments.findMany).not.toHaveBeenCalled();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.staff_subject_assignments.findMany).not.toHaveBeenCalled();
  });

  it('does not fire the unmapped-allow audit hook on the admit path', async () => {
    const prisma = mockPrisma();
    const onUnmappedAllow = jest.fn().mockResolvedValue(undefined);

    await assertHodOwnsSubject(prisma, {
      ...base,
      roles: ['hod', 'principal'],
      onUnmappedAllow,
    });

    expect(onUnmappedAllow).not.toHaveBeenCalled();
  });

  it('still binds an HOD-ONLY caller to their department (the admit is not a hole)', async () => {
    const prisma = mockPrisma();
    (prisma.tenants.findUnique as jest.Mock).mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    // No headship anywhere → refused.
    (prisma.hod_assignments.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.staff.findFirst as jest.Mock).mockResolvedValue({ id: 'staff-1' });
    (prisma.departments.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.trade_departments.findMany as jest.Mock).mockResolvedValue([]);

    await expect(
      assertHodOwnsSubject(prisma, { ...base, roles: ['hod'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.hod_assignments.findMany).toHaveBeenCalled();
  });
});
