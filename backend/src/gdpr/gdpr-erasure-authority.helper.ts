import type { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { assertErasureSubjectInTenant } from './gdpr-erasure-subject.guard';
import {
  admitErasureCase,
  recordedErasureCounts,
} from './gdpr-erasure-case-outcome.helper';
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

/** A completed case keeps its scoped receipt after erasure removes membership.
 * This never authorizes new effects: an unrecorded case still needs the live
 * tenant/organization guard, and a replay still checks the approved case.
 */
export async function admitAuthorizedErasureCase(
  prisma: ErasureAuthorityReader &
    Pick<
      PrismaService,
      | '$queryRaw'
      | '$executeRaw'
      | 'rights_cases'
      | 'security_audit_events'
      | 'privacy_legal_holds'
      | 'guardians'
      | 'clinic_visits'
    >,
  userId: string,
  tenantId: string,
  caseId: string,
  actor?: GdprActorContext,
) {
  try {
    await assertGdprErasureAuthority(prisma, userId, tenantId, actor);
  } catch (error) {
    if (
      !(error instanceof NotFoundException) ||
      !(await recordedErasureCounts(prisma, tenantId, caseId, userId))
    )
      throw error;
    // admitErasureCase locks and validates the exact tenant, subject and
    // caller's current school scope before returning the immutable outcome.
    let recorded: Awaited<ReturnType<typeof admitErasureCase>>;
    try {
      recorded = await admitErasureCase(
        prisma,
        tenantId,
        userId,
        caseId,
        actor,
      );
    } catch (refusal) {
      // No existence oracle: the live guard already answered "not found", so a
      // scope or approval refusal on the recorded case gets that same answer.
      if (refusal instanceof ForbiddenException) throw error;
      throw refusal;
    }
    if (!recorded) throw error;
    return recorded;
  }
  return admitErasureCase(prisma, tenantId, userId, caseId, actor);
}
