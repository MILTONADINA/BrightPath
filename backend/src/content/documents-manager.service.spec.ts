import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DocumentsManagerService } from './documents-manager.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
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

describe('DocumentsManagerService', () => {
  let service: DocumentsManagerService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    documents: { findFirst: jest.Mock; updateMany: jest.Mock };
  };
  let createSignedUrl: jest.Mock;
  let supabase: { getClient: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      documents: { findFirst: jest.fn(), updateMany: jest.fn() },
    };
    createSignedUrl = jest.fn().mockResolvedValue({
      data: { signedUrl: 'http://127.0.0.1:54321/signed?token=xyz' },
      error: null,
    });
    supabase = {
      getClient: jest.fn().mockReturnValue({
        storage: { from: jest.fn().mockReturnValue({ createSignedUrl }) },
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsManagerService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(DocumentsManagerService);
  });

  afterEach(() => jest.clearAllMocks());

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
    it('mints a short-lived signed URL from the object path (never the stored public link)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);

      const result = await service.downloadUrl('u1', 'd1');

      // The permanent world-readable /object/public/ link must NOT be returned.
      expect(result.url).not.toContain('/object/public/');
      expect(result.url).toBe('http://127.0.0.1:54321/signed?token=xyz');
      // Signed from the bucket + object path derived from the stored URL, 1h TTL.
      expect(supabase.getClient().storage.from).toHaveBeenCalledWith('uploads');
      expect(createSignedUrl).toHaveBeenCalledWith(
        't1/documents/abc-p.pdf',
        3600,
      );
    });

    it('returns an empty url (no public-link leak) when signing is unavailable', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);
      createSignedUrl.mockResolvedValue({
        data: null,
        error: { message: 'x' },
      });
      expect(await service.downloadUrl('u1', 'd1')).toEqual({ url: '' });
    });

    it('404s when not owned', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(null);
      await expect(service.downloadUrl('u1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('accessLogs', () => {
    it('returns an empty list for an owned doc (no audit table yet)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.findFirst.mockResolvedValue(ROW);
      expect(await service.accessLogs('u1', 'd1')).toEqual([]);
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

    it('maps document_type→category and persists title/description', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce({ id: 'd1' })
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
        where: { id: 'd1', tenant_id: 't1', deleted_at: null },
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
        .mockResolvedValueOnce({ id: 'd1' })
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'd1', { is_public: true });
      expect(
        prisma.documents.updateMany.mock.calls[0][0].data.access_level,
      ).toBe('public');
    });

    it('translates is_public:false to access_level staff', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce({ id: 'd1' })
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'd1', { is_public: false });
      expect(
        prisma.documents.updateMany.mock.calls[0][0].data.access_level,
      ).toBe('staff');
    });

    it('404s if the row disappears after the update', async () => {
      prisma.documents.findFirst
        .mockResolvedValueOnce({ id: 'd1' })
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
        })
        .mockResolvedValueOnce(ROW);
      prisma.documents.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u9', 'd1', { title: 'X' }, [APP_ROLES.TEACHER]);
      expect(prisma.documents.updateMany).toHaveBeenCalled();
    });
  });
});
