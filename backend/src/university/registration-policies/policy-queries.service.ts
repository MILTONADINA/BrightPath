import { Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  policyAuthorityRefused,
  requirePolicyAuthority,
  type PolicyActor,
} from './policy-authority.helper';
import {
  POLICY_FAMILIES,
  validateScope,
  type PolicyFamily,
} from './policy-contract';

const PROGRAMME_FAMILIES: readonly PolicyFamily[] = [
  'section',
  'browse',
  'waitlist',
];

/** The lists a person picks from, so that no id is ever typed. */
@Injectable()
export class UniversityPolicyQueriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  /** Drafts that can still be published: written on the present head. */
  drafts(
    actor: PolicyActor,
    family: PolicyFamily,
    programmeKey: string,
    limit: number,
    beforeRevision?: number,
  ) {
    validateScope({ family, programme_key: programmeKey });
    return this.prisma.$transaction(async (tx) => {
      await requirePolicyAuthority(tx, actor, family, 'read', this.approvers);
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        family,
        programme_key: programmeKey,
      };
      const head = await tx.tertiary_policy_facts.findFirst({
        where: { ...scope, kind: { not: 'draft' } },
        orderBy: { revision: 'desc' },
        select: { id: true, kind: true },
      });
      const rows = await tx.tertiary_policy_facts.findMany({
        where: {
          ...scope,
          kind: 'draft',
          base_id: head?.id ?? null,
          effective_from: { gt: new Date() },
          ...(beforeRevision ? { revision: { lt: beforeRevision } } : {}),
        },
        orderBy: { revision: 'desc' },
        take: limit + 1,
      });
      return {
        head_id: head?.id ?? null,
        head_state: head?.kind ?? null,
        rows: rows.slice(0, limit),
        next_cursor: rows.length > limit ? rows[limit - 1].revision : null,
        pagination: 'LIVE_KEYSET' as const,
      };
    });
  }

  /** Programme keys of this school that name an academic_programs record. */
  async programmeKeys(actor: PolicyActor, limit: number, after?: string) {
    await this.requireAnyProgrammeAuthority(actor);
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.tertiary_programme_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          academic_program_id: { not: null },
          ...(after ? { programme_key: { gt: after } } : {}),
        },
        distinct: ['programme_key'],
        orderBy: [{ programme_key: 'asc' }, { version: 'desc' }],
        select: { programme_key: true, academic_program_id: true },
        take: limit + 1,
      });
      const page = rows.slice(0, limit);
      const programmes = await tx.academic_programs.findMany({
        where: {
          tenant_id: actor.tenantId,
          id: {
            in: page.flatMap((row) => row.academic_program_id ?? []),
          },
        },
        select: { id: true, name: true, code: true },
        take: limit,
      });
      const byId = new Map(programmes.map((row) => [row.id, row]));
      return {
        data: page.flatMap((row) => {
          const found = byId.get(row.academic_program_id ?? '');
          return found
            ? [
                {
                  programme_key: row.programme_key,
                  name: found.name,
                  code: found.code,
                },
              ]
            : [];
        }),
        next_cursor:
          rows.length > limit ? page[page.length - 1].programme_key : null,
        pagination: 'LIVE_KEYSET' as const,
      };
    });
  }

  /** Any one programme family's stored authority admits the key list. */
  private async requireAnyProgrammeAuthority(actor: PolicyActor) {
    for (const family of POLICY_FAMILIES) {
      if (!PROGRAMME_FAMILIES.includes(family)) continue;
      try {
        await this.prisma.$transaction((tx) =>
          requirePolicyAuthority(tx, actor, family, 'read', this.approvers),
        );
        return;
      } catch (error) {
        if (family === PROGRAMME_FAMILIES[PROGRAMME_FAMILIES.length - 1])
          throw error;
      }
    }
    policyAuthorityRefused();
  }
}
