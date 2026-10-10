import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { LIBRARY_CAPABILITY_ROLES } from './library-organization-scope.helper';
import { logLibraryDenial } from './library-observability.helper';

export interface LibraryBorrowerRef {
  type: 'student' | 'staff';
  id: string;
}

export interface LibraryBorrowerActor {
  /** True when a desk role (librarian / administrator) may act for another borrower. */
  delegated: boolean;
  /** The caller's own live borrower record in the school, if any. */
  own: LibraryBorrowerRef | null;
}

/**
 * Who the caller may act as (BP-LIBRARY-RESERVE-001): the verified caller's own
 * borrower record, or - only with a desk role in THIS school - another
 * borrower. Fails closed when the caller holds no role in the school. A role
 * row for another school contributes nothing (INV-TENANCY-002).
 */
export async function resolveLibraryBorrowerActor(
  prisma: PrismaService,
  actor: { tenantId: string; userId: string },
  organizationId: string,
): Promise<LibraryBorrowerActor> {
  const rows = await resolveActorRoleRows(prisma, actor.tenantId, actor.userId);
  const roles = rolesEffectiveInOrganization(rows, organizationId)
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  if (roles.length === 0) {
    // A role row for another school contributes nothing: counted, redacted.
    logLibraryDenial(
      'library.borrower.resolve',
      'CAPABILITY_MISS',
      actor.tenantId,
      organizationId,
    );
    throw new ForbiddenException('Caller has no role in this school');
  }
  const delegated = roles.some((role) =>
    LIBRARY_CAPABILITY_ROLES['library.loan.commit'].includes(role),
  );
  const student = await prisma.students.findFirst({
    where: {
      profile_id: actor.userId,
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (student) return { delegated, own: { type: 'student', id: student.id } };
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: actor.userId,
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  return { delegated, own: staff ? { type: 'staff', id: staff.id } : null };
}
