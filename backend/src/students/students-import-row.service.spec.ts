/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_row_effects @ 20260904180000_durable_bulk_import_jobs.sql
 */
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { StudentsImportRowService } from './students-import-row.service';

jest.mock('../onboarding/invitation-role-ceiling', () => ({
  assertInviterCanGrant: jest.fn().mockResolvedValue(undefined),
}));

const dto: any = {
  organization_id: 'org-1',
  first_name: 'Amina',
  last_name: 'Diallo',
  admission_number: 'ADM-1',
  date_of_birth: '2012-01-01',
  gender: 'female',
  enrollment_date: '2026-08-24',
};

describe('StudentsImportRowService [PENDING MIGRATION — NOT DEPLOYED: bulk_import_row_effects]', () => {
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    organizations: { findFirst: jest.fn() },
    bulk_import_row_effects: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
  };
  prisma.$transaction = jest.fn((operation) => operation(prisma));
  const students: any = { createInOrganization: jest.fn() };
  const service = new StudentsImportRowService(prisma, students);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    prisma.bulk_import_row_effects.findUnique.mockResolvedValue(null);
    students.createInOrganization.mockResolvedValue({ id: 'student-1' });
  });

  it('authorizes the exact target organization and delegates canonical creation', async () => {
    await expect(service.create(dto, 'admin-1')).resolves.toEqual({
      id: 'student-1',
    });

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'org-1',
        tenant_id: 'tenant-1',
        is_active: true,
        NOT: { type: 'group' },
        schools: { is: { tenant_id: 'tenant-1', is_active: true } },
      }),
      select: { id: true },
    });
    expect(assertInviterCanGrant).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'admin-1',
      'student',
      'org-1',
      ['admin', 'principal'],
    );
    expect(students.createInOrganization).toHaveBeenCalledWith(
      expect.not.objectContaining({ organization_id: expect.anything() }),
      'admin-1',
      'org-1',
      undefined,
    );
  });

  it('fails closed when the actor has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'actor-without-tenant')).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });

  it('rejects a destination outside the actor tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce(null);

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(assertInviterCanGrant).not.toHaveBeenCalled();
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });

  it('propagates the role ceiling before the student mutation', async () => {
    (assertInviterCanGrant as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('outside authorized school'),
    );

    await expect(service.create(dto, 'admin-1')).rejects.toThrow(
      'outside authorized school',
    );
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });

  it('never treats a pre-existing natural-key student as this job row', async () => {
    students.createInOrganization.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('duplicate admission', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.create(dto, 'admin-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('reconciles an exact committed receipt without requiring the school to remain active', async () => {
    const effect = {
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      jobId: '11111111-1111-4111-8111-111111111111',
      rowIndex: 0,
      sourceRow: 2,
      intentFingerprint: 'f'.repeat(64),
    };
    prisma.bulk_import_row_effects.findUnique.mockResolvedValueOnce({
      tenant_id: effect.tenantId,
      organization_id: effect.organizationId,
      job_id: effect.jobId,
      row_index: effect.rowIndex,
      source_row: effect.sourceRow,
      entity_type: 'students',
      intent_fingerprint: effect.intentFingerprint,
      effect_id: 'student-owned-by-receipt',
    });
    prisma.students.findFirst.mockResolvedValueOnce({
      id: 'student-owned-by-receipt',
    });

    await expect(service.create(dto, 'admin-1', effect)).resolves.toEqual({
      id: 'student-owned-by-receipt',
    });

    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(students.createInOrganization).not.toHaveBeenCalled();
  });
});
