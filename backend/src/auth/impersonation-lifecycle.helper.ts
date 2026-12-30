import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { assertSupportElevationNotExpired } from './security-principal-threat.helper';

export async function endImpersonationSession(
  prisma: Pick<PrismaService, '$queryRaw' | '$transaction'>,
  sessionId: string,
  actorId: string,
  tenantId: string | undefined,
  scope?: ActorOrganizationScope,
  allowGlobalPlatformAdmin = false,
) {
  if (!tenantId && !allowGlobalPlatformAdmin) {
    throw new NotFoundException('Impersonation session not found');
  }
  const tenantFilter = tenantId
    ? Prisma.sql`AND il.tenant_id = ${tenantId}::uuid`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<
    Array<{
      tenant_id: string;
      admin_id: string;
      target_user_id: string;
      expires_at: Date | null;
      ended_at: Date | null;
      organization_id: string | null;
      school_id: string | null;
    }>
  >(Prisma.sql`
    SELECT il.tenant_id, il.admin_id, il.target_user_id,
           il.expires_at, il.ended_at,
           target.organization_id, target.school_id
    FROM impersonation_logs il
    JOIN profiles target
      ON target.id = il.target_user_id
     AND target.tenant_id = il.tenant_id
    WHERE il.id = ${sessionId}::uuid
      ${tenantFilter}
    LIMIT 1
  `);
  const session = rows[0];
  if (!session) throw new NotFoundException('Impersonation session not found');
  // Feature 82 FR-011: expired or expiry-less -> 403 SUPPORT_ELEVATION_EXPIRED.
  assertSupportElevationNotExpired(
    { expires_at: session.expires_at },
    new Date(),
  );
  if (session.ended_at) {
    throw new BadRequestException('Impersonation session has already ended');
  }
  if (
    session.organization_id &&
    session.school_id &&
    session.organization_id !== session.school_id
  ) {
    throw new ForbiddenException(
      'Impersonation target has ambiguous school scope',
    );
  }
  if (!allowGlobalPlatformAdmin) {
    assertScopeCoversOrganization(
      scope ?? { tenantWide: false, organizationIds: [] },
      session.organization_id ?? session.school_id,
      'the target school',
    );
  }
  // INV-SEC-010 / INV-CONC-002: the end and its audit row commit together, so
  // a failed audit insert leaves the session open for a retry instead of an
  // ended session with no audit row and a retry refused as 'already ended'.
  await prisma.$transaction(async (tx) => {
    const updated = await tx.$executeRaw(Prisma.sql`
      UPDATE impersonation_logs
      SET ended_at = NOW()
      WHERE id = ${sessionId}::uuid
        AND tenant_id = ${session.tenant_id}::uuid
        AND ended_at IS NULL
    `);
    if (updated !== 1) {
      throw new BadRequestException('Impersonation session has already ended');
    }
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO audit_logs
        (user_id, action, resource_type, resource_id, changes, status, tenant_id, created_at)
      VALUES (
        ${actorId}::uuid,
        ${
          actorId === session.admin_id
            ? 'impersonation.ended'
            : 'impersonation.force_ended'
        },
        'impersonation',
        ${sessionId}::uuid,
        ${JSON.stringify({
          originalAdminId: session.admin_id,
          targetUserId: session.target_user_id,
        })}::jsonb,
        'success',
        ${session.tenant_id}::uuid,
        NOW()
      )
    `);
  });
  return { success: true };
}
