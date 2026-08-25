import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  alumniStudentScopeWhere,
  assertAlumniInScope,
  assertStudentInAlumniScope,
  eventOrganizerScopeWhere,
} from './alumni-organization-scope.helper';

describe('alumni organization scope', () => {
  const schoolA = { tenantWide: false, organizationIds: ['school-a'] };
  const tenantWide = { tenantWide: true, organizationIds: [] };

  it('filters alumni through the authoritative student school', () => {
    expect(alumniStudentScopeWhere(schoolA)).toEqual({
      students: { is: { organization_id: { in: ['school-a'] } } },
    });
    expect(alumniStudentScopeWhere(tenantWide)).toEqual({});
  });

  it('filters school-scoped events through the organizer staff school', () => {
    expect(eventOrganizerScopeWhere(schoolA)).toEqual({
      users: {
        is: {
          staff: {
            is: {
              organization_id: { in: ['school-a'] },
              deleted_at: null,
            },
          },
        },
      },
    });
  });

  it('fails closed when RolesGuard scope is absent', () => {
    expect(() => alumniStudentScopeWhere(undefined)).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a same-tenant school-B alumnus on school-A authority', async () => {
    const prisma = {
      alumni: {
        findFirst: jest.fn().mockResolvedValue({
          students: { organization_id: 'school-b' },
        }),
      },
    } as unknown as PrismaService;

    await expect(
      assertAlumniInScope(prisma, 'tenant-1', 'alumni-b', schoolA),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves same-school and explicit tenant-wide student access', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-a',
          organization_id: 'school-a',
        }),
      },
    } as unknown as PrismaService;

    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'student-a', schoolA),
    ).resolves.toBe('school-a');
    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'student-a', tenantWide),
    ).resolves.toBeNull();
  });

  it('hides missing or foreign-tenant student identities', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    await expect(
      assertStudentInAlumniScope(prisma, 'tenant-1', 'foreign', tenantWide),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
