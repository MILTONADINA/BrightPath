import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContentDocumentsService } from './content-documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';

describe('ContentDocumentsService', () => {
  let service: ContentDocumentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    documents: { findFirst: jest.Mock; updateMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      documents: { findFirst: jest.fn(), updateMany: jest.fn() },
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

  it('soft-deletes a tenant-owned document', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.documents.findFirst.mockResolvedValue({ id: 'd1' });
    prisma.documents.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.remove('d1', 'u1');

    expect(prisma.documents.findFirst).toHaveBeenCalledWith({
      where: { id: 'd1', tenant_id: 't1', deleted_at: null },
      // R68: also reads access_level + uploaded_by for the confidentiality gate.
      select: { id: true, access_level: true, uploaded_by: true },
    });
    expect(prisma.documents.updateMany).toHaveBeenCalledWith({
      where: { id: 'd1', tenant_id: 't1', deleted_at: null },
      data: expect.objectContaining({ deleted_at: expect.any(Date) }),
    });
    expect(result).toEqual({ id: 'd1', deleted: true });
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
});
