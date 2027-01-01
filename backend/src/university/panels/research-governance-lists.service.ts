import {
  projectSchool,
  capabilityChoices,
  decisionMembers,
} from './research-governance-choices.helper';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { requireResearchApprover } from '../university-research-named-approver.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';

const PAGE = 100;
const FAMILIES = [
  ['university.research_panels', 'appoint', 'end'],
  ['university.research_capabilities', 'issue', 'revoke'],
] as const;

export interface GovernancePage {
  organizationId: string;
  cursor?: string;
}

const keyset = <T>(rows: T[], key: (row: T) => string) => ({
  pagination: 'LIVE_KEYSET' as const,
  next_cursor: rows.length > PAGE ? key(rows[PAGE - 1]) : null,
});

/** FR-035: the lists the decision screen needs so that no id is typed. Only a
 * person the school named for a family reads them.
 */
@Injectable()
export class ResearchGovernanceListsService {
  constructor(private readonly prisma: PrismaService) {}

  async decisions(
    context: UniversityAuthorizationContext,
    { organizationId, cursor }: GovernancePage,
  ) {
    const families = await this.namedFamilies(context, organizationId);
    const scope = {
      tenant_id: context.tenantId,
      organization_id: organizationId,
    };
    const rows = await this.prisma.research_governance_decisions.findMany({
      where: {
        ...scope,
        action: { in: families.map(([, begins]) => begins) },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    const endings = await this.prisma.research_governance_decisions.findMany({
      where: {
        ...scope,
        action: { in: ['end', 'revoke'] },
        resource_id: { in: page.map((row) => row.resource_id) },
      },
      select: { resource_id: true },
      take: PAGE,
    });
    const ended = new Set(endings.map((row) => row.resource_id));
    const people = await decisionMembers(
      this.prisma,
      context.tenantId,
      organizationId,
      context.userId,
      page.map((row) => row.subject_user_id),
    );
    const projects = await this.prisma.research_projects.findMany({
      where: {
        ...projectSchool(context.tenantId, organizationId),
        id: { in: page.flatMap((row) => row.project_id ?? []) },
      },
      select: { id: true, title: true },
      take: PAGE,
    });
    const names = new Map(people.map((row) => [row.id, row.full_name]));
    const titles = new Map(projects.map((row) => [row.id, row.title]));
    return {
      ...keyset(rows, (row) => row.id),
      items: page.map((row) => ({
        id: row.id,
        action: row.action,
        resource_id: row.resource_id,
        subject_user_id: row.subject_user_id,
        subject_name: names.get(row.subject_user_id) ?? null,
        project_id: row.project_id,
        project_title: row.project_id
          ? (titles.get(row.project_id) ?? null)
          : null,
        capability: row.capability,
        valid_from: row.valid_from,
        valid_to: row.valid_to,
        ended: ended.has(row.resource_id),
      })),
    };
  }

  async capabilities(
    context: UniversityAuthorizationContext,
    { organizationId }: GovernancePage,
  ) {
    const named = await this.namedFamilies(context, organizationId);
    const items = capabilityChoices(
      named.some(([, action]) => action === 'issue'),
    );
    return { pagination: 'LIVE_KEYSET' as const, items, next_cursor: null };
  }

  async projects(
    context: UniversityAuthorizationContext,
    { organizationId, cursor }: GovernancePage,
  ) {
    await this.namedFamilies(context, organizationId);
    const rows = await this.prisma.research_projects.findMany({
      where: {
        ...projectSchool(context.tenantId, organizationId),
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, title: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    return {
      ...keyset(rows, (row) => row.id),
      items: rows
        .slice(0, PAGE)
        .map((row) => ({ id: row.id, label: row.title })),
    };
  }

  /** Staff of the school with a sign-in, never the caller (no self-decision). */
  async people(
    context: UniversityAuthorizationContext,
    { organizationId, cursor }: GovernancePage,
  ) {
    await this.namedFamilies(context, organizationId);
    const rows = await this.prisma.staff.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: organizationId,
        deleted_at: null,
        user_id: { not: context.userId },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, user_id: true, staff_number: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    const profiles = await this.prisma.profiles.findMany({
      where: {
        tenant_id: context.tenantId,
        id: { in: page.map((row) => row.user_id) },
      },
      select: { id: true, full_name: true },
      take: PAGE,
    });
    const names = new Map(profiles.map((row) => [row.id, row.full_name]));
    return {
      ...keyset(rows, (row) => row.id),
      items: page.map((row) => ({
        id: row.user_id,
        label: `${names.get(row.user_id) ?? 'Name not recorded'} (${row.staff_number})`,
      })),
    };
  }

  /** The families the school named this person for; none refuses. */
  private async namedFamilies(
    context: UniversityAuthorizationContext,
    organizationId: string,
  ) {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const named: (typeof FAMILIES)[number][] = [];
    let refusal: ForbiddenException | undefined;
    for (const entry of FAMILIES) {
      try {
        await requireResearchApprover(this.prisma, {
          tenantId: context.tenantId,
          organizationId,
          personId: context.userId,
          family: entry[0],
        });
        named.push(entry);
      } catch (error) {
        if (!(error instanceof ForbiddenException)) throw error;
        refusal = error;
      }
    }
    if (named.length === 0 && refusal) throw refusal;
    return named;
  }
}
