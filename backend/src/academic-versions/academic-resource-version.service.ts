import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  byIntent,
  guarded,
  school,
  supersedeCurrent,
  tenantToday,
} from './academic-resource-version-scope.helper';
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
  academicIntentDigest,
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

  publish(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryResourcePublishDto,
  ) {
    return this.write(actorId, tenantId, scope, dto, async () => ({
      key: randomUUID(),
      versionNo: 1,
    }));
  }

  supersede(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    resourceKey: string,
    dto: RecordBoundaryResourceSupersedeDto,
  ) {
    return this.write(actorId, tenantId, scope, dto, async (tx, org) =>
      supersedeCurrent(tx, tenantId, org, resourceKey, dto),
    );
  }

  list(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryResourceListQueryDto,
  ) {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, scope);
      return listResources(
        this.prisma,
        tenantId,
        org,
        query,
        await tenantToday(this.prisma, tenantId),
      );
    });
  }

  history(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    resourceKey: string,
  ) {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, scope);
      return resourceHistory(
        this.prisma,
        tenantId,
        org,
        resourceKey,
        await tenantToday(this.prisma, tenantId),
      );
    });
  }

  private write(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryResourcePublishDto,
    plan: (
      tx: Prisma.TransactionClient,
      org: string,
    ) => Promise<{ key: string; versionNo: number }>,
  ): Promise<ResourceView> {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, scope);
      const today = await tenantToday(this.prisma, tenantId);
      const digest = academicIntentDigest(dto);
      const replay = await byIntent(
        this.prisma,
        tenantId,
        org,
        dto.intent_id,
        digest,
        today,
      );
      if (replay) return replay;
      assertResourceValues(dto);
      try {
        const row: ResourceRow = await this.prisma.$transaction(
          async (tx) => {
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
                availability: dto.availability.map((w) => ({
                  ...w,
                })) as unknown as Prisma.InputJsonValue,
                accessibility: dto.accessibility,
                safety_assertions: storedSafety(
                  dto,
                ) as unknown as Prisma.InputJsonValue,
                evidence_provenance: dto.evidence_provenance,
                status: 'published',
                published_by: actorId,
                intent_id: dto.intent_id,
                intent_digest: digest,
              },
              select: RESOURCE_SELECT,
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        return toResourceView(row, today);
      } catch (error) {
        if (error instanceof DomainException) throw error;
        // Retry after response loss: the committed version of this intent.
        const winner = await byIntent(
          this.prisma,
          tenantId,
          org,
          dto.intent_id,
          digest,
          today,
        );
        if (winner) return winner;
        return rethrowAcademicWriteError(error, 'The resource');
      }
    });
  }
}
