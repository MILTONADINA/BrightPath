import { Test, TestingModule } from '@nestjs/testing';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetAttachmentsService', () => {
  let service: TvetAttachmentsService;

  const mockPrismaService = {
    attachment_logbooks: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetAttachmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TvetAttachmentsService>(TvetAttachmentsService);
    jest.clearAllMocks();
  });

  describe('findLogbookEntries (R4-04 cross-tenant read IDOR)', () => {
    it('scopes the query by the caller tenant_id, not just attachment_id', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([
        { id: 'lb1' },
      ]);

      await service.findLogbookEntries('att-b', 'tenant-a');

      // Regression guard: WITHOUT the tenant filter the where clause would be
      // only { attachment_id }, letting tenant A read tenant B's logbook.
      expect(
        mockPrismaService.attachment_logbooks.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { attachment_id: 'att-b', tenant_id: 'tenant-a' },
        }),
      );
    });

    it('fails closed when tenant context is missing (matches no rows)', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([]);

      await service.findLogbookEntries('att-b');

      expect(
        mockPrismaService.attachment_logbooks.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { attachment_id: 'att-b', tenant_id: '' },
        }),
      );
    });
  });
});
