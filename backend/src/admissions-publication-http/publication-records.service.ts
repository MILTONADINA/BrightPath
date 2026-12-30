import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import {
  badCursor,
  clampLimit,
} from '../admissions/admissions-application-query-helper';
import {
  PUBLICATION_FAMILIES,
  type PublicationKind,
} from '../admissions/admissions-policy-publication-input.helper';
import {
  latestPublication,
  type PublicationTarget,
} from '../admissions/admissions-policy-publication-store.helper';
import {
  publicationNotFound,
  type PublicationRequest,
} from '../admissions/admissions-publication-grant.helper';
import { assertSchoolMember } from '../admissions/admissions-publication-preconditions.helper';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { nominations } from '../approver-grants/approver-grants-read.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import type { PublicationRecordsQueryDto } from './dto/publication-view.dto';

/**
 * Feature 04 FR-026: the recorded value sets of one family, for a person the
 * school currently names for it. A read for people; no dependent operation uses
 * it (FR-023). Every query carries the tenant and the school.
 */
@Injectable({ scope: Scope.REQUEST })
export class AdmissionsPublicationRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: PublicationRequest,
  ) {}

  async list(
    kind: PublicationKind,
    organizationId: string,
    query: PublicationRecordsQueryDto,
  ) {
    const user = this.request.user;
    const tenantId = user?.tenant_id;
    const userId = user?.sub;
    if (!tenantId || !userId || user.actorSub || user.impersonationSessionId)
      publicationNotFound();
    await assertSchoolMember(this.prisma, tenantId, organizationId, userId);
    const family = PUBLICATION_FAMILIES[kind];
    await this.approvers.requireNamedApprover(organizationId, family, userId);
    const at = await databaseNow(this.prisma);
    if (!at) publicationNotFound();
    const named = await nominations(this.prisma, {
      tenantId,
      organizationId,
      family,
      at,
    });
    const own = named.find((row) => row.principal_id === userId);
    if (!own) publicationNotFound();

    const where = {
      tenant_id: tenantId,
      organization_id: organizationId,
      kind,
    };
    const { cursor } = query;
    if (cursor) {
      const known =
        await this.prisma.admission_publication_authorships.findFirst({
          where: { ...where, id: cursor },
          select: { id: true },
        });
      if (!known) throw badCursor();
    }
    const limit = clampLimit(query.limit);
    const rows = await this.prisma.admission_publication_authorships.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, limit);
    const versions = new Map<string, Promise<number>>();
    const data = await Promise.all(
      page.map(async (row) => {
        const scope = `${row.programme_id}/${row.period_id}`;
        const version =
          versions.get(scope) ??
          this.currentVersion(tenantId, userId, organizationId, kind, row);
        versions.set(scope, version);
        return {
          ...row,
          own: row.authored_by === userId,
          current_version: await version,
        };
      }),
    );
    const hasMore = rows.length > limit;
    return {
      grant_id: own.id,
      pagination: 'LIVE_KEYSET' as const,
      data,
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      },
    };
  }

  private async currentVersion(
    tenantId: string,
    userId: string,
    organizationId: string,
    kind: PublicationKind,
    row: { programme_id: string | null; period_id: string | null },
  ): Promise<number> {
    const target: PublicationTarget =
      kind === 'CAPACITY'
        ? {
            kind,
            organization_id: organizationId,
            programme_id: row.programme_id ?? '',
            period_id: row.period_id ?? '',
          }
        : { kind, organization_id: organizationId };
    const latest = await latestPublication(
      this.prisma,
      { tenantId, userId },
      target,
    );
    return latest?.version ?? 0;
  }
}
