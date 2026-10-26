import { allocateLibraryBookCopy } from './library.helpers';
import { ownBorrowerFineWhere } from './library-own-fine-scope.helper';
import { LibraryResourcesService } from './library-resources.service';
import type { PrismaService } from '../prisma/prisma.service';
import { double } from '../../test/support/test-double';

/**
 * INV-VERIFY-013 sweep: queries that read or write a school-scoped record must
 * carry the school (organization_id) predicate, derived server-side. Each case
 * fails if that predicate is removed from the query it names.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';

describe('duplicate open-loan probe is confined to the book school', () => {
  it('filters library_borrowings by the parent book organization', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const client = double<Parameters<typeof allocateLibraryBookCopy>[0]>({
      library_books: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      library_borrowings: { findFirst },
    });

    await allocateLibraryBookCopy(client, 'book-1', 's-1', TENANT, SCHOOL_A);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        book_id: 'book-1',
        borrower_id: 's-1',
        returned_date: null,
        tenant_id: TENANT,
        library_books: { organization_id: SCHOOL_A },
      },
    });
  });
});

describe('own-fine lookup carries the borrower school', () => {
  it('adds organization_id derived from the caller own borrower rows', async () => {
    const prisma = double<PrismaService>({
      students: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'st-1', organization_id: SCHOOL_A },
          { id: 'st-2', organization_id: SCHOOL_A },
        ]),
      },
      staff: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sf-1', organization_id: 'school-b' }]),
      },
    });

    const where = await ownBorrowerFineWhere(prisma, {
      tenantId: TENANT,
      userId: 'user-1',
    });

    expect(where.organization_id).toEqual({ in: [SCHOOL_A, 'school-b'] });
  });

  it('matches no school for a caller with no borrower rows', async () => {
    const prisma = double<PrismaService>({
      students: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const where = await ownBorrowerFineWhere(prisma, {
      tenantId: TENANT,
      userId: 'user-1',
    });
    expect(where.organization_id).toEqual({ in: [] });
  });
});

describe('shared-resource writes repeat the authorized tenant and school', () => {
  function build(
    resourceOrg: string | null,
    roleRows: { role: string; organization_id: string | null }[] = [],
  ) {
    const prisma = {
      user_roles: {
        findMany: jest.fn().mockResolvedValue(roleRows),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      shared_resources: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'res-1',
          created_by: 'u1',
          organization_id: resourceOrg,
        }),
        update: jest.fn().mockResolvedValue({ id: 'res-1' }),
      },
      profiles: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'u2', organization_id: resourceOrg }),
      },
      resource_permissions: {
        findFirst: jest.fn().mockResolvedValue({ id: 'perm-1' }),
        update: jest.fn().mockResolvedValue({ id: 'perm-1' }),
      },
    };
    const service = new LibraryResourcesService(double<PrismaService>(prisma));
    return { prisma, service };
  }

  it('publish updates only the tenant and school that were authorized', async () => {
    const { prisma, service } = build(SCHOOL_A);
    await service.publish('res-1', 'u1', TENANT);
    expect(prisma.shared_resources.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'res-1',
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
      }),
    );
  });

  it('publish of a tenant-wide (no school) resource pins organization_id to null', async () => {
    // A tenant-wide author who created the resource may publish it.
    const { prisma, service } = build(null, [
      { role: 'teacher', organization_id: null },
    ]);
    await service.publish('res-1', 'u1', TENANT);
    expect(prisma.shared_resources.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'res-1',
          tenant_id: TENANT,
          organization_id: null,
          deleted_at: null,
        },
      }),
    );
  });

  it('re-granting refreshes the grant only inside the caller tenant', async () => {
    const { prisma, service } = build(SCHOOL_A);
    await service.grantPermission(
      { resource_id: 'res-1', access_level: 'view', user_id: 'u2' } as never,
      'u1',
      TENANT,
    );
    expect(prisma.resource_permissions.update).toHaveBeenCalledWith({
      where: { id: 'perm-1', tenant_id: TENANT },
      data: { expires_at: null },
    });
  });
});
