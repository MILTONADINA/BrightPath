import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetLogbookEntriesService', () => {
  let service: TvetLogbookEntriesService;

  const mockPrismaService = {
    industry_attachments: { findFirst: jest.fn() },
    attachment_logbooks: { create: jest.fn() },
  };

  const input = {
    attachment_id: 'ia1',
    entry_date: '2026-06-10',
    activities_description: 'Wired a panel',
    skills_learned: 'Crimping',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetLogbookEntriesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TvetLogbookEntriesService>(TvetLogbookEntriesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates a tenant-scoped entry when the attachment is in tenant', async () => {
    mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
      id: 'ia1',
    });
    mockPrismaService.attachment_logbooks.create.mockResolvedValue({
      id: 'lb1',
    });

    const result = await service.createLogbookEntry('t1', input);

    expect(result.id).toBe('lb1');
    expect(mockPrismaService.attachment_logbooks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        attachment_id: 'ia1',
        activities_description: 'Wired a panel',
      }),
    });
  });

  it('rejects with Forbidden when no tenant context', async () => {
    await expect(service.createLogbookEntry('', input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(
      mockPrismaService.industry_attachments.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('rejects when the attachment is not in the caller tenant', async () => {
    mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);

    await expect(
      service.createLogbookEntry('t1', {
        ...input,
        attachment_id: 'ia-other',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockPrismaService.attachment_logbooks.create).not.toHaveBeenCalled();
  });
});
