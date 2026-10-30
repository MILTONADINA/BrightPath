import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContentDocumentsService } from './content-documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';

describe('ContentDocumentsService', () => {
  let service: ContentDocumentsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      // Default caller is tenant-wide: R-LL5 limits writing a document the
      // caller did not upload (and that has no school) to tenant-wide actors.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      students: { findFirst: jest.fn() },
      documents: { findFirst: jest.fn(), updateMany: jest.fn() },
      // INV-STORAGE-006: the bound canonical record is retired with the row.
      file_records: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((operation: (tx: unknown) => unknown) =>
        operation(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentDocumentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ContentDocumentsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('R-LL5: a school-scoped HOD cannot delete an unlabelled document another user uploaded', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue({
      id: 'd1',
      access_level: 'staff',
      uploaded_by: 'u9',
      updated_at: new Date('2026-08-17T01:00:00Z'),
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'hod', organization_id: 'org-a' },
    ]);
    await expect(service.remove('d1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });

  it('soft-deletes a tenant-owned document', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    const observedAt = new Date('2026-08-17T01:00:00Z');
    prisma.documents.findFirst.mockResolvedValue({
      id: 'd1',
      access_level: 'staff',
      uploaded_by: 'u9',
      updated_at: observedAt,
    });
    prisma.documents.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.remove('d1', 'u1');

    expect(prisma.documents.findFirst).toHaveBeenCalledWith({
      where: { id: 'd1', tenant_id: 't1', deleted_at: null },
      // R68: also reads access_level + uploaded_by for the confidentiality gate.
      select: {
        id: true,
        access_level: true,
        uploaded_by: true,
        updated_at: true,
        file_url: true,
        related_entity_type: true,
        related_entity_id: true,
      },
    });
    expect(prisma.documents.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'd1',
        tenant_id: 't1',
        deleted_at: null,
        access_level: 'staff',
        updated_at: observedAt,
      },
      data: expect.objectContaining({ deleted_at: expect.any(Date) }),
    });
    expect(result).toEqual({ id: 'd1', deleted: true });
    const audit = prisma.$executeRaw.mock.calls[0][0];
    expect(audit.strings.join(' ')).toContain('document_access_logs');
    expect(audit.values).toEqual(['t1', 'd1', 'u1', 'deleted']);
  });

  // R68: the destructive path must honor the per-document confidentiality tier —
  // a HOD (in @Delete's roles, barred from CONFIDENTIAL_READ_ROLES) must not be
  // able to soft-delete a confidential doc it cannot even read.
  it('R68: blocks a confidential-barred role (HOD) from deleting a confidential doc', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue({
      id: 'd1',
      access_level: 'confidential',
      uploaded_by: 'u9',
      updated_at: new Date('2026-08-17T01:00:00Z'),
    });
    await expect(
      service.remove('d1', 'u1', [APP_ROLES.HOD]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });

  it('R68: allows an admin-tier role to delete a confidential doc', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue({
      id: 'd1',
      access_level: 'confidential',
      uploaded_by: 'u9',
      updated_at: new Date('2026-08-17T01:00:00Z'),
    });
    prisma.documents.updateMany.mockResolvedValue({ count: 1 });
    const result = await service.remove('d1', 'u1', [APP_ROLES.ADMIN]);
    expect(result).toEqual({ id: 'd1', deleted: true });
    expect(prisma.documents.updateMany).toHaveBeenCalled();
  });

  it('throws 404 when the document is not in the caller tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue(null);

    await expect(service.remove('d1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a caller with no tenant (no cross-tenant leak)', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);

    await expect(service.remove('d1', 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.documents.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a stale-authorized delete after the row becomes confidential', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    const observed = {
      id: 'd1',
      access_level: 'staff',
      uploaded_by: 'u9',
      updated_at: new Date('2026-08-17T01:00:00Z'),
    };
    const current = {
      access_level: 'confidential',
      updated_at: new Date('2026-08-17T01:00:01Z'),
    };
    prisma.documents.findFirst.mockResolvedValueOnce(observed);
    prisma.documents.updateMany.mockImplementationOnce(({ where }: any) =>
      Promise.resolve({
        count:
          (where.access_level === undefined ||
            where.access_level === current.access_level) &&
          (where.updated_at === undefined ||
            where.updated_at.getTime() === current.updated_at.getTime())
            ? 1
            : 0,
      }),
    );

    await expect(
      service.remove('d1', 'u1', [APP_ROLES.HOD]),
    ).rejects.toMatchObject({
      status: 409,
      message: 'Document changed; retry the request',
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  describe('INV-STORAGE-006 evidence retirement', () => {
    it('retires the canonical record bound to the deleted document in the same transaction', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue({
        id: 'd1',
        access_level: 'staff',
        uploaded_by: 'u1',
        updated_at: new Date(),
        file_url: 't1/document/2026/0f0e.pdf',
      });
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      prisma.file_records.updateMany.mockResolvedValue({ count: 1 });

      await service.remove('d1', 'u1');

      expect(prisma.file_records.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          path: 't1/document/2026/0f0e.pdf',
          deleted_at: null,
          OR: [{ entity_type: 'document', entity_id: 'd1' }],
        },
        data: { deleted_at: expect.any(Date) },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('derives the key from a legacy public URL and never retires on a failed CAS', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue({
        id: 'd1',
        access_level: 'staff',
        uploaded_by: 'u1',
        updated_at: new Date(),
        file_url:
          'https://p.supabase.co/storage/v1/object/public/uploads/t1/documents/uuid-p.pdf',
      });
      prisma.documents.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.remove('d1', 'u1')).rejects.toMatchObject({
        status: 409,
        message: 'Document changed; retry the request',
      });
      expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
    });
  });

  // ADR-006: a document filed against school A's student is not deletable by a
  // school-B role row, even though the route's role gate passes.
  it("ADR-006: refuses to delete another school's student document", async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue({
      id: 'd1',
      access_level: 'staff',
      uploaded_by: 'u9',
      updated_at: new Date('2026-08-17T01:00:00Z'),
      file_url: 'x',
      related_entity_type: 'student',
      related_entity_id: 'stu-a',
    });
    prisma.students.findFirst.mockResolvedValue({ organization_id: 'org-a' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'hod', organization_id: 'org-b' },
    ]);
    await expect(
      service.remove('d1', 'u1', [APP_ROLES.HOD]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });
});
