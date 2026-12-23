import { ForbiddenException } from '@nestjs/common';
import { GuardianImportService } from './guardian-import.service';
import type { ImportGuardianLinkDto } from './dto/import-guardian-link.dto';

/**
 * SEC-F5 (INV-TENANCY-002, ADR-006): POST /guardians/import-link is admitted by
 * an ADMIN/PRINCIPAL row. The learner's school must be authorized by THAT row,
 * not by any row the caller holds. The ceiling is exercised for real here (not
 * mocked) so the exploit is reproduced end to end up to the saga boundary.
 */
const dto: ImportGuardianLinkDto = {
  email: 'attacker-mailbox@example.test',
  first_name: 'Eve',
  last_name: 'Mallory',
  phone: '+254700000009',
  admission_number: 'B-0001',
  relationship: 'mother',
};

function harness(
  rows: Array<{ role: string; organization_id: string | null }>,
) {
  const prisma: any = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'student-b', organization_id: 'school-b' }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    security_audit_events: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const supabase: any = {
    auth: { admin: { inviteUserByEmail: jest.fn(), deleteUser: jest.fn() } },
  };
  return {
    service: new GuardianImportService(prisma, supabase),
    prisma,
    supabase,
  };
}

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('SEC-F5 guardian import authorizes the learner school from route rows only', () => {
  it('SEC-F5 ADMIN@A + PARENT@B cannot make anyone the primary guardian of a school-B learner', async () => {
    const h = harness([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'parent', organization_id: 'school-b' },
    ]);

    await expect(
      h.service.importLink(dto, 'admin-a', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.security_audit_events.create).not.toHaveBeenCalled();
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.supabase.auth.admin.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('SEC-F5 ADMIN@A + TEACHER@B is refused for a school-B learner too', async () => {
    const h = harness([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    await expect(
      h.service.importLink(dto, 'admin-a', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('SEC-F5 a PRINCIPAL@B row still passes authorization for its own school', async () => {
    const h = harness([{ role: 'principal', organization_id: 'school-b' }]);
    // Authorization passes, so the provisioning saga is reached.
    h.prisma.security_audit_events.create.mockRejectedValue(
      new Error('saga-reached'),
    );

    const outcome = await h.service
      .importLink(dto, 'principal-b', 'tenant-1')
      .catch((error: unknown) => error);
    expect(outcome).not.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.security_audit_events.create).toHaveBeenCalled();
  });
});
