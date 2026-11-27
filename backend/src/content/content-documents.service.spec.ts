import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContentDocumentsService } from './content-documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import {
  atTimestampVersion,
  timestampMatchesVersion,
} from '../common/timestamp-version';

/** A tenant-wide grant (organization_id IS NULL): INV-TENANCY-013 adds no school predicate. */
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };

describe('ContentDocumentsService', () => {
  let service: ContentDocumentsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      documents: { findFirst: jest.fn(), updateMany: jest.fn() },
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

    const result = await service.remove('d1', 'u1', undefined, TENANT_WIDE);

    expect(prisma.documents.findFirst).toHaveBeenCalledWith({
      where: { id: 'd1', tenant_id: 't1', deleted_at: null },
      // R68: also reads access_level + uploaded_by for the confidentiality gate.
      select: {
        id: true,
        access_level: true,
        uploaded_by: true,
        updated_at: true,
      },
    });
    expect(prisma.documents.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'd1',
        tenant_id: 't1',
        deleted_at: null,
        access_level: 'staff',
        updated_at: atTimestampVersion(observedAt),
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
            timestampMatchesVersion(current.updated_at, where.updated_at))
            ? 1
            : 0,
      }),
    );

    await expect(service.remove('d1', 'u1', [APP_ROLES.HOD])).rejects.toThrow(
      'Document changed; retry the request',
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
