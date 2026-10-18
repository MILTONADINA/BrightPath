import type { PrismaService } from '../prisma/prisma.service';
import { assertErasureSubjectInTenant } from './gdpr-erasure-subject.guard';
import {
  assertGdprSubjectOrganizationAuthority,
  type GdprActorContext,
} from './gdpr-subject-organization.guard';

type ErasureAuthorityReader = Pick<
  PrismaService,
  'profiles' | 'user_roles' | 'students' | 'staff'
>;

/** Keep subject membership and school authority inside the erasure tx. */
export async function assertGdprErasureAuthority(
  prisma: ErasureAuthorityReader,
  userId: string,
  tenantId: string,
  actor?: GdprActorContext,
): Promise<void> {
  await assertErasureSubjectInTenant(prisma, userId, tenantId);
  if (actor) {
    await assertGdprSubjectOrganizationAuthority(
      prisma,
      userId,
      tenantId,
      actor,
    );
  }
}
