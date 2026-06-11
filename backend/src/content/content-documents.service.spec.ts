import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContentDocumentsService } from './content-documents.service';
import { PrismaService } from '../prisma/prisma.service';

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
      select: { id: true },
    });
    expect(prisma.documents.updateMany).toHaveBeenCalledWith({
      where: { id: 'd1', tenant_id: 't1', deleted_at: null },
      data: expect.objectContaining({ deleted_at: expect.any(Date) }),
    });
    expect(result).toEqual({ id: 'd1', deleted: true });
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
