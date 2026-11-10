import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  removeSchoolAssignedSubject,
  updateSchoolAssignedSubject,
} from './subject-legacy-write.helper';

/**
 * FR-001 (BP-GLOBAL-AC-003): the legacy subject PATCH and DELETE may write only a
 * school-assigned subject. A quarantined subject (no school), an absent id and
 * another tenant's id all answer the same 404 and perform no write.
 */
describe('FR-001 legacy subject writes are school-predicated', () => {
  const tenantId = 't1';
  const id = 's1';
  let row: unknown;
  let prisma: any;

  beforeEach(() => {
    row = { needs_school_assignment: false, organization_id: 'school-a' };
    prisma = {
      subjects: {
        findFirst: jest.fn(async () => row),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      departments: { findFirst: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id }]),
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
  });

  it('FR-001 refuses to update a quarantined subject with the uniform 404 and no write', async () => {
    row = { needs_school_assignment: true, organization_id: null };
    await expect(
      updateSchoolAssignedSubject(prisma as PrismaService, tenantId, id, {
        name: 'Biology',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.subjects.updateMany).not.toHaveBeenCalled();
  });

  it('FR-001 refuses to delete a quarantined subject before any locked count or delete', async () => {
    row = { needs_school_assignment: true, organization_id: null };
    await expect(
      removeSchoolAssignedSubject(prisma as PrismaService, tenantId, id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
  });

  it('FR-001 treats an absent or other-tenant subject as not found (uniform, no existence signal)', async () => {
    row = null;
    await expect(
      updateSchoolAssignedSubject(prisma as PrismaService, tenantId, id, {
        name: 'Biology',
      } as any),
    ).rejects.toThrow('Subject not found');
    expect(prisma.subjects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id, tenant_id: tenantId } }),
    );
    expect(prisma.subjects.updateMany).not.toHaveBeenCalled();
  });

  it('FR-001 updates only a school-assigned subject, predicated on needs_school_assignment=false', async () => {
    await updateSchoolAssignedSubject(prisma as PrismaService, tenantId, id, {
      name: 'Biology',
    } as any);
    expect(prisma.subjects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id, tenant_id: tenantId, needs_school_assignment: false },
      }),
    );
  });

  it('FR-001 a school-assigned subject with no organization_id is still refused (no tenant-wide default)', async () => {
    row = { needs_school_assignment: false, organization_id: null };
    await expect(
      removeSchoolAssignedSubject(prisma as PrismaService, tenantId, id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.subjects.deleteMany).not.toHaveBeenCalled();
  });
});
