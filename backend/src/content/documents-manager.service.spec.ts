import { Test, TestingModule } from '@nestjs/testing';
import { BadGatewayException, NotFoundException } from '@nestjs/common';
import { DocumentsManagerService } from './documents-manager.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { APP_ROLES } from '../auth/app-roles';

const ROW = {
  id: 'd1',
  tenant_id: 't1',
  title: 'Policy',
  description: null,
  file_name: 'p.pdf',
  file_url:
    'http://127.0.0.1:54321/storage/v1/object/public/uploads/t1/documents/abc-p.pdf',
  file_size: BigInt(2048),
  file_type: 'application/pdf',
  category: 'administrative',
  uploaded_by: 'u9',
  access_level: 'public',
  related_entity_type: null,
  related_entity_id: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-02T00:00:00Z'),
};

const WRITE_GUARD = {
  id: 'd1',
  access_level: 'public',
  uploaded_by: 'u9',
  updated_at: ROW.updated_at,
};

describe('DocumentsManagerService', () => {
  let service: DocumentsManagerService;
  let prisma: any;
  let createSignedUrl: jest.Mock;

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
      documents: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
      },
      // INV-STORAGE-006: canonical records behind document keys.
      file_records: { findMany: jest.fn().mockResolvedValue([]) },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn((operation: (tx: unknown) => unknown) =>
        operation(prisma),
      ),
    };
    // FilesStorageService.getSignedDownloadUrl(key, fileName, category).
    createSignedUrl = jest
      .fn()
      .mockResolvedValue('http://127.0.0.1:54321/signed?token=xyz');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsManagerService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: FilesStorageService,
          useValue: { getSignedDownloadUrl: createSignedUrl },
        },
      ],
    }).compile();
    service = module.get(DocumentsManagerService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('list', () => {
    it('returns a bounded tenant page and excludes restricted rows in SQL', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: null },
      ]);
      prisma.documents.findMany.mockResolvedValue([ROW]);
      prisma.documents.count.mockResolvedValue(3);

      const result = await service.list('u1', [APP_ROLES.TEACHER], {
        page: 2,
        limit: 1,
        documentType: 'administrative',
        search: 'policy',
      });

      expect(prisma.documents.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          deleted_at: null,
          is_archived: false,
          category: 'administrative',
          AND: [
            {
              OR: [
                { access_level: null },
                {
                  access_level: {
                    in: ['', 'public', 'staff', 'staff_only'],
                  },
                },
                { uploaded_by: 'u1' },
              ],
            },
            {
              OR: [
                { title: { contains: 'policy', mode: 'insensitive' } },
                { file_name: { contains: 'policy', mode: 'insensitive' } },
                { description: { contains: 'policy', mode: 'insensitive' } },
              ],
            },
          ],
        },
        select: expect.any(Object),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: 1,
        take: 1,
      });
      expect(prisma.documents.count).toHaveBeenCalledWith({
        where: prisma.documents.findMany.mock.calls[0][0].where,
      });
      expect(result.items[0]).toMatchObject({ id: 'd1', file_url: '' });
      expect(result.pageInfo).toEqual({
        page: 2,
        limit: 1,
        total: 3,
        hasMore: true,
      });
    });

    it('does not add a restricted-row predicate for an admin reader', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: null },
      ]);
      prisma.documents.findMany.mockResolvedValue([]);
      prisma.documents.count.mockResolvedValue(0);

      await service.list('u1', [APP_ROLES.ADMIN], {});

      expect(prisma.documents.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        deleted_at: null,
        is_archived: false,
      });
      expect(prisma.documents.findMany.mock.calls[0][0].take).toBe(25);
    });

    it('fails instead of presenting an empty library when tenant resolution fails', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.list('u1', [APP_ROLES.TEACHER], {}),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.findMany).not.toHaveBeenCalled();
      expect(prisma.documents.count).not.toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('maps a tenant-owned row to the portal Document shape', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);

      const dto = await service.getById('u1', 'd1');

      expect(prisma.documents.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'd1', tenant_id: 't1', deleted_at: null },
        }),
      );
      expect(dto).toMatchObject({
        id: 'd1',
        document_type: 'administrative',
        mime_type: 'application/pdf',
        file_size: 2048,
        is_public: true,
        access_level: 'public',
        organization_id: null,
        folder: null,
        tags: [],
        version: 1,
        parent_document_id: null,
        created_at: '2026-01-01T00:00:00.000Z',
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw.mock.calls[0][0].values).toEqual([
        't1',
        'd1',
        'u1',
        'viewed',
      ]);
    });

    it('never leaks the raw permanent public file_url in the DTO (PII)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);

      const dto = await service.getById('u1', 'd1');

      // The persisted getPublicUrl link is a non-expiring, unauthenticated
      // handle to confidential bytes — it must NOT appear in the response.
      expect(dto.file_url).toBe('');
      expect(dto.file_url).not.toContain('/object/public/');
      expect(JSON.stringify(dto)).not.toContain(ROW.file_url);
    });

    it('404s a caller with no tenant (no cross-tenant leak)', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.getById('u1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.documents.findFirst).not.toHaveBeenCalled();
    });

    it('404s when the row is not in the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(null);
      await expect(service.getById('u1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('defaults access_level to staff when null', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue({
        ...ROW,
        access_level: null,
      });
      const dto = await service.getById('u1', 'd1');
      expect(dto.access_level).toBe('staff');
      expect(dto.is_public).toBe(false);
    });
  });

  describe('downloadUrl', () => {
    it('mints a short-lived signed URL for a legacy object of the retired writer (never the stored public link)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);

      const result = await service.downloadUrl('u1', 'd1');

      // The permanent world-readable /object/public/ link must NOT be returned.
      expect(result.url).not.toContain('/object/public/');
      expect(result.url).toBe('http://127.0.0.1:54321/signed?token=xyz');
      // INV-STORAGE-006: the key derived from the stored URL, under the
      // guarded signer (uploads bucket, download disposition, 1h TTL).
      expect(createSignedUrl).toHaveBeenCalledWith(
        't1/documents/abc-p.pdf',
        'p.pdf',
        'document',
      );
      expect(prisma.$executeRaw.mock.calls[0][0].values).toEqual([
        't1',
        'd1',
        'u1',
        'downloaded',
      ]);
    });

    it('returns a dependency error when signing is unavailable', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);
      createSignedUrl.mockResolvedValue(undefined);
      await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
        BadGatewayException,
      );
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it.each([
      'not-a-storage-url',
      'https://x/storage/v1/object/public/uploads/%E0%A4%A',
      'https://x/storage/v1/object/public/other-bucket/t1/documents/abc-p.pdf',
      'http://127.0.0.1:54321/storage/v1/object/public/uploads/t2/documents/abc-p.pdf',
      't1/chat_attachment/2026/someone-else.pdf',
    ])(
      'INV-STORAGE-006: never signs a stored reference outside the legacy shape (%s)',
      async (fileUrl) => {
        prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
        prisma.documents.findFirst.mockResolvedValue({
          ...ROW,
          file_url: fileUrl,
        });
        await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(createSignedUrl).not.toHaveBeenCalled();
      },
    );

    it('INV-STORAGE-006: mints for the usable canonical record bound to this document', async () => {
      const key = 't1/document/2026/0f0e.pdf';
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue({ ...ROW, file_url: key });
      prisma.file_records.findMany.mockResolvedValue([
        {
          id: 'file-1',
          path: key,
          file_name: 'policy.pdf',
          category: 'document',
          ingest_state: 'usable',
          entity_type: 'document',
          entity_id: 'd1',
          uploaded_by: 'u9',
          deleted_at: null,
        },
      ]);
      await expect(service.downloadUrl('u1', 'd1')).resolves.toEqual({
        url: 'http://127.0.0.1:54321/signed?token=xyz',
      });
      expect(createSignedUrl).toHaveBeenCalledWith(
        key,
        'policy.pdf',
        'document',
      );
    });

    it.each([
      [
        'bound to another document',
        { entity_id: 'd-other' },
        NotFoundException,
      ],
      ['still quarantined', { ingest_state: 'quarantined' }, 'FILE.NOT_READY'],
      [
        'rejected by inspection',
        { ingest_state: 'rejected' },
        NotFoundException,
      ],
    ])(
      'INV-STORAGE-006: never mints for a canonical record %s',
      async (_label, over, expected) => {
        const key = 't1/document/2026/0f0e.pdf';
        prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
        prisma.documents.findFirst.mockResolvedValue({ ...ROW, file_url: key });
        prisma.file_records.findMany.mockResolvedValue([
          {
            id: 'file-1',
            path: key,
            file_name: 'policy.pdf',
            category: 'document',
            ingest_state: 'usable',
            entity_type: 'document',
            entity_id: 'd1',
            uploaded_by: 'u9',
            deleted_at: null,
            ...over,
          },
        ]);
        const outcome = service.downloadUrl('u1', 'd1');
        if (typeof expected === 'string') {
          await expect(outcome).rejects.toMatchObject({ code: expected });
        } else {
          await expect(outcome).rejects.toBeInstanceOf(expected);
        }
        expect(createSignedUrl).not.toHaveBeenCalled();
      },
    );

    it('404s when not owned', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(null);
      await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('accessLogs', () => {
    it('returns real non-empty tenant-scoped audit rows', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          id: 'log-real-tag',
          document_id: 'd1',
          user_id: 'reader-real-tag',
          action: 'viewed',
          ip_address: '192.0.2.7',
          created_at: new Date('2026-08-17T01:02:03Z'),
        },
      ]);
      const logs = await service.accessLogs('u1', 'd1');
      expect(logs).toHaveLength(1);
      expect(logs[0]).toEqual({
        id: 'log-real-tag',
        document_id: 'd1',
        user_id: 'reader-real-tag',
        action: 'viewed',
        ip_address: '192.0.2.7',
        created_at: '2026-08-17T01:02:03.000Z',
      });
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join(' ')).toContain('document_access_logs');
      expect(query.values).toEqual(['t1', 'd1']);
    });

    it('404s when not owned', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(null);
      await expect(service.accessLogs('u1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  // R61: access_level was stored but never enforced — any staff READ_ROLE could
  // read/download a 'confidential'/'admin_only' (HR/medical/ID) document merely
  // by holding the endpoint role. Enforce the per-document confidentiality tier.
  describe('access_level enforcement (R61)', () => {
    const CONFIDENTIAL = {
      ...ROW,
      access_level: 'confidential',
      uploaded_by: 'u9',
    };

    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(CONFIDENTIAL);
    });

    it('404s a broad read-role (TEACHER) on a confidential document', async () => {
      await expect(
        service.getById('u1', 'd1', [APP_ROLES.TEACHER]),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('404s a LIBRARIAN on the download path and mints NO signed URL', async () => {
      await expect(
        service.downloadUrl('u1', 'd1', [APP_ROLES.LIBRARIAN]),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(createSignedUrl).not.toHaveBeenCalled();
    });

    it('404s a REGISTRAR/HOD on access-logs for a confidential document', async () => {
      await expect(
        service.accessLogs('u1', 'd1', [APP_ROLES.REGISTRAR]),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('allows an admin-tier role to read a confidential document', async () => {
      const dto = await service.getById('u1', 'd1', [APP_ROLES.ADMIN]);
      expect(dto.id).toBe('d1');
    });

    it('allows the uploader to read their own confidential doc regardless of role', async () => {
      const dto = await service.getById('u9', 'd1', [APP_ROLES.TEACHER]);
      expect(dto.id).toBe('d1');
    });

    it('still serves a non-restricted (staff) document to a TEACHER', async () => {
      prisma.documents.findFirst.mockResolvedValue({
        ...ROW,
        access_level: 'staff',
      });
      const dto = await service.getById('u1', 'd1', [APP_ROLES.TEACHER]);
      expect(dto.id).toBe('d1');
    });

    // R72: fail CLOSED — the portal's restrictive labels ('owner_only',
    // 'specific_users') and any unknown/typo value must be treated as restricted,
    // not passed through as the old confidential/admin_only-only whitelist did.
    it.each(['owner_only', 'specific_users', 'confidental', 'medical'])(
      "404s a TEACHER on a non-standard restrictive level '%s' (fail closed)",
      async (level) => {
        prisma.documents.findFirst.mockResolvedValue({
          ...ROW,
          access_level: level,
          uploaded_by: 'u9',
        });
        await expect(
          service.getById('u1', 'd1', [APP_ROLES.TEACHER]),
        ).rejects.toBeInstanceOf(NotFoundException);
      },
    );

    it('still allows an admin-tier role to read an owner_only document', async () => {
      prisma.documents.findFirst.mockResolvedValue({
        ...ROW,
        access_level: 'owner_only',
        uploaded_by: 'u9',
      });
      const dto = await service.getById('u1', 'd1', [APP_ROLES.ADMIN]);
      expect(dto.id).toBe('d1');
    });
  });

  describe('update', () => {
    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    });

    it('404s a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.update('u1', 'd1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.updateMany).not.toHaveBeenCalled();
    });

    it('404s when the doc is not owned', async () => {
      prisma.documents.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.update('u1', 'd1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.updateMany).not.toHaveBeenCalled();
    });

    it('R-LL5: a school-scoped HOD cannot edit an unlabelled document another user uploaded', async () => {
      prisma.documents.findFirst.mockResolvedValueOnce(WRITE_GUARD);
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'hod', organization_id: 'org-a' },
      ]);
      await expect(
        service.update('u1', 'd1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.updateMany).not.toHaveBeenCalled();
    });

    it('maps document_type→category and persists title/description', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce(WRITE_GUARD)
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });

      await service.update('u1', 'd1', {
        title: 'New',
        description: 'Desc',
        document_type: 'financial',
        access_level: 'staff',
        folder: 'ignored',
        tags: ['ignored'],
      });

      expect(prisma.documents.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'd1',
          tenant_id: 't1',
          deleted_at: null,
          access_level: 'public',
          updated_at: ROW.updated_at,
        },
        data: expect.objectContaining({
          title: 'New',
          description: 'Desc',
          category: 'financial',
          access_level: 'staff',
          updated_at: expect.any(Date),
        }),
      });
      const data = prisma.documents.updateMany.mock.calls[0][0].data;
      expect(data.folder).toBeUndefined();
      expect(data.tags).toBeUndefined();
    });

    it('translates is_public:true to access_level public when access_level absent', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce(WRITE_GUARD)
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'd1', { is_public: true });
      expect(
        prisma.documents.updateMany.mock.calls[0][0].data.access_level,
      ).toBe('public');
    });

    it('translates is_public:false to access_level staff', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce(WRITE_GUARD)
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'd1', { is_public: false });
      expect(
        prisma.documents.updateMany.mock.calls[0][0].data.access_level,
      ).toBe('staff');
    });

    it.each(['owner_only', 'specific_users', 'confidential', 'admin_only'])(
      'preserves restrictive access_level %s when round-tripping is_public:false',
      async (accessLevel) => {
        prisma.documents.findFirst
          .mockResolvedValueOnce({
            ...WRITE_GUARD,
            access_level: accessLevel,
          })
          .mockResolvedValueOnce({ ...ROW, access_level: accessLevel });
        prisma.documents.updateMany.mockResolvedValue({ count: 1 });

        await service.update('u1', 'd1', { is_public: false }, [
          APP_ROLES.ADMIN,
        ]);

        expect(
          prisma.documents.updateMany.mock.calls[0][0].data.access_level,
        ).toBeUndefined();
      },
    );

    it('404s if the row disappears after the update', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce(WRITE_GUARD)
        .mockResolvedValueOnce(null);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await expect(
        service.update('u1', 'd1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // R68: the metadata write must honor the SAME per-document confidentiality
    // tier as the read path, else a HOD/REGISTRAR (in WRITE_ROLES but barred
    // from CONFIDENTIAL_READ_ROLES) could downgrade access_level then read the PII.
    it('R68: blocks a confidential-barred role (HOD) from editing a confidential doc', async () => {
      prisma.documents.findFirst.mockResolvedValueOnce({
        id: 'd1',
        access_level: 'confidential',
        uploaded_by: 'u9',
        updated_at: ROW.updated_at,
      });
      await expect(
        service.update('u1', 'd1', { access_level: 'public' }, [APP_ROLES.HOD]),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.updateMany).not.toHaveBeenCalled();
    });

    it('R68: allows an admin-tier role to edit a confidential doc', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce({
          id: 'd1',
          access_level: 'confidential',
          uploaded_by: 'u9',
          updated_at: ROW.updated_at,
        })
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'd1', { title: 'X' }, [APP_ROLES.ADMIN]);
      expect(prisma.documents.updateMany).toHaveBeenCalled();
    });

    it('R68: allows the uploader to edit their own confidential doc', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce({
          id: 'd1',
          access_level: 'confidential',
          uploaded_by: 'u9',
          updated_at: ROW.updated_at,
        })
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u9', 'd1', { title: 'X' }, [APP_ROLES.TEACHER]);
      expect(prisma.documents.updateMany).toHaveBeenCalled();
    });

    it('rejects a stale-authorized update after the row becomes confidential', async () => {
      const observed = {
        ...WRITE_GUARD,
        access_level: 'staff',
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
        service.update('u1', 'd1', { title: 'stale-edit-tag' }, [
          APP_ROLES.HOD,
        ]),
      ).rejects.toMatchObject({
        status: 409,
        message: 'Document changed; retry the request',
      });
      expect(prisma.documents.findFirst).toHaveBeenCalledTimes(1);
    });
  });
  // ADR-006: the table has no school column, so a document filed against a
  // student belongs to that student's school. A school-B reader must not reach
  // it by UUID on ANY single-document path.
  describe('school scope (ADR-006)', () => {
    const SCHOOL_A = 'org-a';
    const SCHOOL_B = 'org-b';
    const filed = {
      ...ROW,
      related_entity_type: 'student',
      related_entity_id: 'stu-a',
    };
    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(filed);
      prisma.students.findFirst.mockResolvedValue({
        organization_id: SCHOOL_A,
      });
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'registrar', organization_id: SCHOOL_B },
      ]);
    });

    it('404s getById, download and access-logs for another school', async () => {
      const roles = [APP_ROLES.REGISTRAR];
      await expect(service.getById('u1', 'd1', roles)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(
        service.downloadUrl('u1', 'd1', roles),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.accessLogs('u1', 'd1', roles),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(createSignedUrl).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('404s an update for another school and writes nothing', async () => {
      await expect(
        service.update('u1', 'd1', { title: 'x' }, [APP_ROLES.REGISTRAR]),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.documents.updateMany).not.toHaveBeenCalled();
    });

    it('serves the same document to a role row in the owning school', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'registrar', organization_id: SCHOOL_A },
      ]);
      await expect(
        service.getById('u1', 'd1', [APP_ROLES.REGISTRAR]),
      ).resolves.toMatchObject({ id: 'd1' });
    });
  });
});
