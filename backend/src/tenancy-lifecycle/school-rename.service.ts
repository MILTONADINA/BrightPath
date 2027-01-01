import { beforeWrite } from '../common/errors/before-write.helper';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { TenancyLifecycleRenameSchoolDto } from './dto/school-rename.dto';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

/**
 * BP-SCHOOL-RENAME-001 (feature 36 FR-016). A rename appends one immutable
 * display-name version for the leaf school and mirrors the current label onto
 * the leaf organization and its school profile. Tenant, group and school
 * identity and every academic/financial reference (ids) are untouched; the
 * label is never an authorization input. A replayed intent returns the same
 * version; a stale base_version is refused.
 */
@Injectable()
export class SchoolRenameService {
  constructor(private readonly prisma: PrismaService) {}

  async rename(
    tenantId: string,
    organizationId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: TenancyLifecycleRenameSchoolDto,
  ) {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    const { intent_id, ...request } = dto;
    const digest = lifecycleRequestDigest('SCHOOL_RENAME', {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...request,
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const execute = await beforeWrite(async () => {
          await lockCurrentOwner(tx, tenantId, actorUserId);
          const org = await tx.organizations.findFirst({
            where: { id: organizationId, tenant_id: tenantId, type: 'school' },
            select: { id: true, name: true },
          });
          if (
            !org ||
            (await tx.schools.count({
              where: { tenant_id: tenantId, organization_id: organizationId },
            })) !== 1
          ) {
            throw new DomainException(
              ErrorCode.RESOURCE_NOT_FOUND,
              'School not found',
            );
          }
          assertScopeCoversOrganization(
            actorScope,
            organizationId,
            'that school',
          );
          const replay = replayOrRefuse(
            await tx.school_name_versions.findUnique({
              where: {
                tenant_id_intent_id: { tenant_id: tenantId, intent_id },
              },
            }),
            digest,
          );
          if (replay) return () => replay;

          const latest = await tx.school_name_versions.findFirst({
            where: { tenant_id: tenantId, organization_id: organizationId },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const current = latest?.version ?? 0;
          if (dto.base_version !== current) {
            throw new DomainException(
              ErrorCode.SCHOOL_NAME_VERSION_CONFLICT,
              'The school name changed since base_version',
              { current_version: current },
            );
          }
          return async () => {
            const version = await tx.school_name_versions.create({
              data: {
                tenant_id: tenantId,
                organization_id: organizationId,
                version: current + 1,
                display_name: dto.display_name,
                previous_name: org.name,
                intent_id,
                request_digest: digest,
                actor_id: actorUserId,
              },
            });
            const leaf = await tx.organizations.updateMany({
              where: {
                id: organizationId,
                tenant_id: tenantId,
                type: 'school',
              },
              data: { name: dto.display_name, updated_at: new Date() },
            });
            const profile = await tx.schools.updateMany({
              where: { organization_id: organizationId, tenant_id: tenantId },
              data: { name: dto.display_name, updated_at: new Date() },
            });
            if (leaf.count !== 1 || profile.count !== 1)
              throw new DomainException(
                ErrorCode.RESOURCE_NOT_FOUND,
                'School not found',
              );
            await writeLifecycleAudit(tx, {
              tenantId,
              actorUserId,
              action: 'SCHOOL_RENAME',
              resourceType: 'organization',
              resourceId: organizationId,
              changes: { version: version.version },
            });
            return version;
          };
        });
        return execute();
      });
    } catch (error) {
      // A concurrent rename from the same base took the next version.
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.SCHOOL_NAME_VERSION_CONFLICT,
        'A concurrent rename took this version; re-read and retry',
      );
    }
  }
}
