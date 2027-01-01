import { fillReviewPage } from './conduct-review-page.helper';
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { nominations } from '../../approver-grants/approver-grants-read.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertConductPrincipal,
  authorityDenied,
} from './conduct-authority-ceremony.helper';
import { reviewActor } from './conduct-review-access.helper';
import type {
  ConductReviewQueryDto,
  ConductReviewPageDto,
} from './conduct-review-list.dto';

@Injectable()
export class ConductReviewListService {
  constructor(
    private readonly db: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  list(
    req: Request,
    query: ConductReviewQueryDto,
  ): Promise<ConductReviewPageDto> {
    return this.db.$transaction(async (tx) => {
      const { actor, scope, now } = await reviewActor(
        tx,
        req,
        query.organization_id,
      );
      const { tenantId, principalId: person } = actor;
      const school = scope.organization_id;
      const mine = query.view === 'mine';
      const safety = query.family === 'safety';
      const family = safety
        ? 'conduct.safety_appointments'
        : 'conduct.purpose_grants';
      const page: ConductReviewPageDto = {
        pagination: 'LIVE_KEYSET',
        data: [],
        nextCursor: null,
      };
      if (mine) {
        if (!safety) authorityDenied();
        await assertConductPrincipal(tx, actor, school, person);
      } else {
        await this.named.requireNamedApprover(school, family, person, tx);
        const own = await nominations(tx, {
          tenantId,
          organizationId: school,
          family,
          personId: person,
          at: now,
        });
        const grant = own.find((row) => row.granted_by !== person);
        if (!grant) authorityDenied();
        page.authority_grant_id = grant.id;
        page.expected_authority_version = grant.version;
        const policy = await tx.conduct_policy_versions.findFirst({
          where: {
            ...scope,
            effective_from: { lte: now },
            OR: [{ effective_until: null }, { effective_until: { gt: now } }],
          },
          select: { id: true },
          orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
        });
        page.policy_version_id = policy?.id;
      }
      return fillReviewPage(tx, query, page, { actor, scope, now });
    });
  }
}
