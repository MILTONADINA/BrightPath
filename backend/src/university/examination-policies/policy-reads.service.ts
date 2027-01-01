import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import { assertPolicyScope } from './policy-lifecycle.helper';
import type { PolicyFamily } from './policy-values.helper';
import { storedPolicyValues } from './policy-columns.helper';

/** FR-030: the lists a screen needs so that no id is typed. */
@Injectable()
export class ExaminationPolicyReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async programmes(
    context: UniversityAuthorizationContext,
    organizationId: string,
    cursor?: string,
    limit = 100,
  ) {
    assertPolicyScope(context, organizationId);
    const rows = await this.prisma.academic_programs.findMany({
      where: {
        tenant_id: context.tenantId,
        academic_departments: {
          tenant_id: context.tenantId,
          faculties: {
            tenant_id: context.tenantId,
            organization_id: organizationId,
          },
        },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, name: true, code: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async drafts(
    context: UniversityAuthorizationContext,
    input: {
      organizationId: string;
      programmeId: string;
      family: PolicyFamily;
      beforeRevision?: number;
      limit?: number;
    },
    now = new Date(),
  ) {
    assertPolicyScope(context, input.organizationId);
    const limit = input.limit ?? 25;
    const scope = {
      tenant_id: context.tenantId,
      organization_id: input.organizationId,
      programme_id: input.programmeId,
      family: input.family,
    };
    const head = await this.prisma.research_policy_events.findFirst({
      where: { ...scope, transition: { not: 'draft' } },
      orderBy: { revision: 'desc' },
    });
    const rows = await this.prisma.research_policy_events.findMany({
      where: {
        ...scope,
        transition: 'draft',
        ...(input.beforeRevision
          ? { revision: { lt: input.beforeRevision } }
          : {}),
      },
      orderBy: { revision: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const decided = await this.prisma.research_policy_events.findMany({
      where: { ...scope, transition: { not: 'draft' } },
      orderBy: { revision: 'desc' },
      take: 100,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      history: decided.map((row) => ({
        id: row.id,
        version: row.revision,
        action: row.transition,
        valid_from: row.valid_from,
        valid_to: row.valid_to,
        reason: row.reason,
      })),
      head_id: head?.id ?? null,
      scheduled:
        head?.transition === 'publish' && head.valid_from > now
          ? {
              id: head.id,
              version: head.revision,
              valid_from: head.valid_from,
              valid_to: head.valid_to,
            }
          : null,
      items: page.map((row) => ({
        id: row.id,
        family: row.family,
        version: row.revision,
        state: row.transition,
        values: storedPolicyValues(input.family, row),
        expected_head_id: row.previous_id,
        valid_from: row.valid_from,
        valid_to: row.valid_to,
        reason: row.reason,
        drafted_by_me: row.actor_id === context.userId,
        publishable:
          !input.beforeRevision &&
          row.id === page[0].id &&
          row.actor_id !== context.userId &&
          row.previous_id === (head?.id ?? null) &&
          row.valid_from > now,
      })),
      next_before_revision:
        rows.length > limit ? page[page.length - 1].revision : null,
    };
  }
}
