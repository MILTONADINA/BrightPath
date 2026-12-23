import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  byIntent,
  guarded,
  planFirst,
  school,
  supersedeCurrent,
  tenantToday,
} from './academic-resource-version-scope.helper';
import type {
  AcademicResourcePublishDto,
  AcademicResourceSupersedeDto,
} from './academic-resource-version-facility.dto';
import {
  FACILITY_LINK_MIGRATION,
  LinkedResourceRow,
  toLinkedView,
} from './academic-resource-version-facility.helper';
import {
  revalidationFor,
  revalidationOfChange,
} from './academic-resource-version-revalidation.helper';
import {
  assertResourceValues,
  listResources,
  resourceHistory,
} from './academic-resource-version.helper';
import { appendVersion } from './academic-resource-version-write.helper';
import {
  academicIntentDigest,
  rethrowAcademicWriteError,
} from './academic-version-common.helper';
import { RecordBoundaryResourceListQueryDto } from './dto/record-boundary-resource.dto';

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
    dto: AcademicResourcePublishDto,
  ) {
    return this.write(
      actorId,
      tenantId,
      scope,
      dto,
      (tx, org) => planFirst(tx, tenantId, org, dto.facility_id),
      (row, _org, today) => Promise.resolve(toLinkedView(row, today)),
    );
  }

  supersede(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    resourceKey: string,
    dto: AcademicResourceSupersedeDto,
  ) {
    return this.write(
      actorId,
      tenantId,
      scope,
      dto,
      (tx, org) => supersedeCurrent(tx, tenantId, org, resourceKey, dto),
      // A fresh write and a replay answer from the same stored version (FR-038).
      async (row, org, today) => ({
        ...toLinkedView(row, today),
        revalidation: await revalidationFor(this.prisma, tenantId, org, row),
      }),
    );
  }

  /** A further page of what one superseding version invalidated (FR-038). */
  invalidatedBookings(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    resourceKey: string,
    versionNo: number,
    cursor?: string,
  ) {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, scope);
      return revalidationOfChange(this.prisma, tenantId, org, {
        resourceKey,
        versionNo,
        cursor,
      });
    }, FACILITY_LINK_MIGRATION);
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

  private write<T>(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: AcademicResourcePublishDto,
    plan: (
      tx: Prisma.TransactionClient,
      org: string,
    ) => Promise<{
      key: string;
      versionNo: number;
      facilityId: string | null;
    }>,
    respond: (row: LinkedResourceRow, org: string, today: string) => Promise<T>,
  ): Promise<T> {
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
      );
      if (replay) return respond(replay, org, today);
      assertResourceValues(dto);
      let row: LinkedResourceRow;
      try {
        row = await this.prisma.$transaction(
          async (tx) => {
            const next = await plan(tx, org);
            return appendVersion(tx, dto, {
              tenantId,
              organizationId: org,
              actorId,
              digest,
              ...next,
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        if (error instanceof DomainException) throw error;
        // Retry after response loss: the committed version of this intent.
        const winner = await byIntent(
          this.prisma,
          tenantId,
          org,
          dto.intent_id,
          digest,
        );
        if (!winner) return rethrowAcademicWriteError(error, 'The resource');
        row = winner;
      }
      return respond(row, org, today);
    }, FACILITY_LINK_MIGRATION);
  }
}
