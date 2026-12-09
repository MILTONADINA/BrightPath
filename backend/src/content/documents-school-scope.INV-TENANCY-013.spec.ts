import { NotFoundException } from '@nestjs/common';
import { DocumentsManagerService } from './documents-manager.service';
import { ContentDocumentsService } from './content-documents.service';
import { APP_ROLES } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * INV-TENANCY-013 — documents carry no school column, so a caller whose route
 * authority is bound to one school (an ADR-006 leaf) cannot prove that any
 * other uploader's document belongs to that school. Such a caller reads,
 * downloads, edits and deletes only the documents they uploaded; every other
 * tenant document is indistinguishable from a missing one (404 / empty page).
 * A tenant-wide caller keeps the tenant-wide visibility it had before.
 *
 * The prisma double evaluates the `uploaded_by` predicate the way PostgreSQL
 * would, so a predicate missing from the query lets the sibling-school row
 * through exactly as the red-team scenario describes.
 */

const SCHOOL_A_TEACHER = 'teacher-school-a';
const SCHOOL_B_UPLOADER = 'registrar-school-b';
const SCHOOL_A_ONLY: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['org-school-a'],
};
const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

// A school-B HR attachment left at the column default (staff_only).
const SCHOOL_B_DOC = {
  id: 'doc-school-b',
  tenant_id: 'tenant-1',
  title: 'Staff medical form',
  description: null,
  file_name: 'medical.pdf',
  file_url:
    'http://127.0.0.1:54321/storage/v1/object/public/file-promoted/tenant-1/documents/medical.pdf',
  file_size: BigInt(10),
  file_type: 'application/pdf',
  category: 'hr',
  uploaded_by: SCHOOL_B_UPLOADER,
  access_level: 'staff_only',
  related_entity_type: 'staff',
  related_entity_id: 'staff-school-b',
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-02T00:00:00Z'),
  lifecycle_state: null,
  safe_name: 'medical.pdf',
};

type Where = Record<string, unknown> & { AND?: Where[] };

/** Every `uploaded_by` equality the where (and its AND list) imposes. */
function uploaderPredicates(where: Where | undefined): unknown[] {
  if (!where) return [];
  const own = 'uploaded_by' in where ? [where.uploaded_by] : [];
  return [...own, ...(where.AND ?? []).flatMap(uploaderPredicates)];
}

function matches(where: Where | undefined): boolean {
  return uploaderPredicates(where).every(
    (value) => value === SCHOOL_B_DOC.uploaded_by,
  );
}

function prismaDouble() {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    documents: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(matches(where) ? SCHOOL_B_DOC : null),
      ),
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(matches(where) ? [SCHOOL_B_DOC] : []),
      ),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(matches(where) ? 1 : 0),
      ),
      updateMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve({ count: matches(where) ? 1 : 0 }),
      ),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((op: (tx: unknown) => unknown) => op(prisma)),
  };
  return prisma;
}

function supabaseDouble() {
  const createSignedUrl = jest.fn().mockResolvedValue({
    data: { signedUrl: 'http://127.0.0.1:54321/signed' },
    error: null,
  });
  return {
    createSignedUrl,
    getClient: () => ({
      storage: { from: () => ({ createSignedUrl }) },
    }),
  };
}

function managerService() {
  const prisma = prismaDouble();
  const supabase = supabaseDouble();
  const service = new DocumentsManagerService(
    prisma as never,
    supabase as never,
  );
  return { prisma, supabase, service };
}

const TEACHER = [APP_ROLES.TEACHER];
const PRINCIPAL = [APP_ROLES.PRINCIPAL];

describe('INV-TENANCY-013: a school-scoped caller never reaches another school\u2019s document', () => {
  it('GET /documents lists and counts nothing a school-A teacher did not upload', async () => {
    const { service } = managerService();
    const page = await service.list(
      SCHOOL_A_TEACHER,
      TEACHER,
      {},
      SCHOOL_A_ONLY,
    );
    expect(page.items).toEqual([]);
    expect(page.pageInfo.total).toBe(0);
  });

  it('GET /documents/:id/download answers 404 and mints no signed URL', async () => {
    const { service, supabase, prisma } = managerService();
    await expect(
      service.downloadUrl(
        SCHOOL_A_TEACHER,
        SCHOOL_B_DOC.id,
        TEACHER,
        SCHOOL_A_ONLY,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(supabase.createSignedUrl).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('GET /documents/:id and /access-logs answer the same 404 as a missing document', async () => {
    const { service, prisma } = managerService();
    await expect(
      service.getById(
        SCHOOL_A_TEACHER,
        SCHOOL_B_DOC.id,
        TEACHER,
        SCHOOL_A_ONLY,
      ),
    ).rejects.toThrow('Document not found');
    await expect(
      service.accessLogs(
        SCHOOL_A_TEACHER,
        SCHOOL_B_DOC.id,
        TEACHER,
        SCHOOL_A_ONLY,
      ),
    ).rejects.toThrow('Document not found');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('a school-A principal (confidential tier) still cannot reach a school-B document', async () => {
    const { service } = managerService();
    await expect(
      service.getById(
        SCHOOL_A_TEACHER,
        SCHOOL_B_DOC.id,
        PRINCIPAL,
        SCHOOL_A_ONLY,
      ),
    ).rejects.toThrow('Document not found');
  });

  it('PATCH /documents/:id by a school-A HOD changes nothing in school B', async () => {
    const { service, prisma } = managerService();
    await expect(
      service.update(
        SCHOOL_A_TEACHER,
        SCHOOL_B_DOC.id,
        { access_level: 'public' },
        [APP_ROLES.HOD],
        SCHOOL_A_ONLY,
      ),
    ).rejects.toThrow('Document not found');
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });

  it('DELETE /documents/:id by a school-A admin soft-deletes nothing in school B', async () => {
    const prisma = prismaDouble();
    const service = new ContentDocumentsService(prisma as never);
    await expect(
      service.remove(
        SCHOOL_B_DOC.id,
        SCHOOL_A_TEACHER,
        [APP_ROLES.ADMIN],
        SCHOOL_A_ONLY,
      ),
    ).rejects.toThrow('Document not found');
    expect(prisma.documents.updateMany).not.toHaveBeenCalled();
  });

  it('a missing scope fails closed to the caller\u2019s own uploads', async () => {
    const { service } = managerService();
    const page = await service.list(SCHOOL_A_TEACHER, TEACHER, {});
    expect(page.items).toEqual([]);
  });

  it('the uploader keeps their own document under a school-bound grant', async () => {
    const { service } = managerService();
    const dto = await service.getById(
      SCHOOL_B_UPLOADER,
      SCHOOL_B_DOC.id,
      [APP_ROLES.REGISTRAR],
      { tenantWide: false, organizationIds: ['org-school-b'] },
    );
    expect(dto.id).toBe(SCHOOL_B_DOC.id);
  });

  it('a tenant-wide caller keeps tenant-wide visibility', async () => {
    const { service } = managerService();
    const page = await service.list(SCHOOL_A_TEACHER, TEACHER, {}, TENANT_WIDE);
    expect(page.items.map((item) => item.id)).toEqual([SCHOOL_B_DOC.id]);
    const { url } = await managerService().service.downloadUrl(
      SCHOOL_A_TEACHER,
      SCHOOL_B_DOC.id,
      TEACHER,
      TENANT_WIDE,
    );
    expect(url).toBe('http://127.0.0.1:54321/signed');
  });
});
