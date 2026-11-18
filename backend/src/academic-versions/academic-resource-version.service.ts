import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  RESOURCE_SELECT,
  ResourceRow,
  ResourceView,
  assertResourceValues,
  listResources,
  resourceHistory,
  storedSafety,
  toResourceView,
} from './academic-resource-version.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
  toDbDate,
} from './academic-version-common.helper';
import {
  RecordBoundaryResourceListQueryDto,
  RecordBoundaryResourcePublishDto,
  RecordBoundaryResourceSupersedeDto,
} from './dto/record-boundary-resource.dto';

/**
 * Bookable room/resource definitions (BP-ACADEMIC-RESOURCE-VERSION-001, FR-037,
 * FR-038). One stable identity (resource_key) per room in one school leaf, with
 * effective-dated appended versions. Defining or changing a resource never reserves
 * capacity, grants access or certifies safety; earlier versions stay referenceable.
 */
@Injectable()
export class AcademicResourceVersionService {
  constructor(private readonly prisma: PrismaService) {}

  publish(actorId: string, tenantId: string, scope: ActorOrganizationScope, dto: RecordBoundaryResourcePublishDto) {
    return this.write(actorId, tenantId, scope, dto, async () => ({ key: randomUUID(), versionNo: 1 }));
  }

  supersede(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    resourceKey: string,
    dto: RecordBoundaryResourceSupersedeDto,
  ) {
    return this.write(actorId, tenantId, scope, dto, async (tx, org) => {
      const current = await tx.academic_resource_versions.findFirst({
        where: { tenant_id: tenantId, organization_id: org, resource_key: resourceKey, status: 'published' },
        select: { id: true, version_no: true },
      });
      if (!current) throw academicVersionNotFound('Resource');
      if (current.version_no !== dto.base_version_no) throw academicVersionStale('The resource');
      await tx.academic_resource_versions.updateMany({
        where: { id: current.id, tenant_id: tenantId, organization_id: org, status: 'published' },
        data: { status: 'superseded' },
      });
      return { key: resourceKey, versionNo: current.version_no + 1 };
    });
  }

  list(actorId: string, tenantId: string, scope: ActorOrganizationScope, query: RecordBoundaryResourceListQueryDto) {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, scope);
      return listResources(this.prisma, tenantId, org, query, await this.today(tenantId));
    });
  }

  history(actorId: string, tenantId: string, scope: ActorOrganizationScope, resourceKey: string) {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, scope);
      return resourceHistory(this.prisma, tenantId, org, resourceKey, await this.today(tenantId));
    });
  }

  private write(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryResourcePublishDto,
    plan: (tx: Prisma.TransactionClient, org: string) => Promise<{ key: string; versionNo: number }>,
  ): Promise<ResourceView> {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, scope);
      const today = await this.today(tenantId);
      const digest = academicIntentDigest(dto);
      const replay = await this.byIntent(tenantId, org, dto.intent_id, digest, today);
      if (replay) return replay;
      assertResourceValues(dto);
      try {
        const row: ResourceRow = await this.prisma.$transaction(async (tx) => {
          const next = await plan(tx, org);
          return tx.academic_resource_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: org,
              resource_key: next.key,
              version_no: next.versionNo,
              name: dto.name,
              resource_kind: dto.resource_kind,
              capacity: dto.capacity,
              effective_from: toDbDate(dto.effective_from),
              availability: dto.availability.map((w) => ({ ...w })) as unknown as Prisma.InputJsonValue,
              accessibility: dto.accessibility,
              safety_assertions: storedSafety(dto) as unknown as Prisma.InputJsonValue,
              evidence_provenance: dto.evidence_provenance,
              status: 'published',
              published_by: actorId,
              intent_id: dto.intent_id,
              intent_digest: digest,
            },
            select: RESOURCE_SELECT,
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return toResourceView(row, today);
      } catch (error) {
        if (error instanceof DomainException) throw error;
        // Retry after response loss: the committed version of this intent.
        const winner = await this.byIntent(tenantId, org, dto.intent_id, digest, today);
        if (winner) return winner;
        return rethrowAcademicWriteError(error, 'The resource');
      }
    });
  }

  private async byIntent(tenantId: string, org: string, intentId: string, digest: string, today: string) {
    const row = await this.prisma.academic_resource_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
      select: RESOURCE_SELECT,
    });
    if (!row) return null;
    assertSameIntentDigest(row.intent_digest, digest);
    return toResourceView(row, today);
  }

  private today(tenantId: string): Promise<string> {
    return resolveTenantLocalDate(this.prisma, tenantId);
  }

  private guarded<T>(work: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(ACADEMIC_VERSIONS_FEATURE, ACADEMIC_VERSION_INTENTS_MIGRATION, work);
  }

  private school(actorId: string, tenantId: string, scope: ActorOrganizationScope) {
    return attendanceSchoolScope(this.prisma, actorId, tenantId, scope);
  }
}
