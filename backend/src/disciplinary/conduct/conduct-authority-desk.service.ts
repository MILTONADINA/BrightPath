import { Injectable } from '@nestjs/common';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { databaseNow } from '../../approver-grants/approver-grants-clock.helper';
import { nominations } from '../../approver-grants/approver-grants-read.helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { authorityDenied } from './conduct-authority-ceremony.helper';
import { searchSchoolStaff } from './conduct-authority-desk-people.helper';
import {
  assignmentPage,
  purposeGrantPage,
} from './conduct-authority-desk-records.helper';
import type {
  ConductAuthorityDeskDto,
  ConductAuthorityDeskQueryDto,
  ConductDeskAuthorityDto,
} from './conduct-authority-desk.dto';

const CAPABILITY: Partial<Record<ApproverFamily, string>> = {
  'conduct.safety_appointments': 'conduct_safety_authority',
  'conduct.retention_appointments': 'conduct_retention_operator',
};
const FAMILIES: readonly ApproverFamily[] = [
  'conduct.purpose_grants',
  'conduct.safety_appointments',
  'conduct.retention_appointments',
];

/** Feature 60 FR-023: the named approver's read. The nomination is decided
 * before any record is read, and a family not held returns nothing of it.
 */
@Injectable()
export class ConductAuthorityDeskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: NamedApproverService,
  ) {}

  async read(
    actor: PrincipalActor,
    query: ConductAuthorityDeskQueryDto,
  ): Promise<ConductAuthorityDeskDto> {
    if (actor.impersonated) authorityDenied();
    const scope = {
      tenantId: actor.tenantId,
      organizationId: query.organization_id.toLowerCase(),
    };
    await assertLeafSchool(this.prisma, scope.tenantId, scope.organizationId);
    const at = await databaseNow(this.prisma);
    if (!at) authorityDenied();
    const authority = await this.held(actor, scope.organizationId, at);
    const held = authority.map((entry) => entry.family);
    const policy = await this.prisma.conduct_policy_versions.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        effective_from: { lte: at },
        OR: [{ effective_until: null }, { effective_until: { gt: at } }],
      },
      orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    const staff = query.q
      ? await searchSchoolStaff(
          this.prisma,
          { ...scope, selfId: actor.principalId, at },
          query.q,
        )
      : { people: [], truncated: false };
    const purposes = held.includes('conduct.purpose_grants')
      ? await purposeGrantPage(this.prisma, scope, query.purpose_cursor)
      : { items: [], next: null };
    const capabilities = FAMILIES.filter((family) => held.includes(family))
      .map((family) => CAPABILITY[family])
      .filter((capability): capability is string => !!capability);
    const assignments = capabilities.length
      ? await assignmentPage(
          this.prisma,
          scope,
          capabilities,
          query.assignment_cursor,
        )
      : { items: [], next: null };
    return {
      organization_id: scope.organizationId,
      policy_version_id: policy?.id ?? null,
      authority,
      people: staff.people,
      people_truncated: staff.truncated,
      purpose_grants: purposes.items,
      purpose_next_cursor: purposes.next,
      assignments: assignments.items,
      assignment_next_cursor: assignments.next,
    };
  }

  /** The caller's own nomination per family held; none at all is refused. */
  private async held(
    actor: PrincipalActor,
    organizationId: string,
    at: Date,
  ): Promise<ConductDeskAuthorityDto[]> {
    const authority: ConductDeskAuthorityDto[] = [];
    const refused: { family: ApproverFamily; decision: string }[] = [];
    for (const family of FAMILIES) {
      const decision = await this.approver.decision(
        organizationId,
        family,
        actor.principalId,
      );
      if (decision !== 'NAMED_APPROVER') {
        refused.push({ family, decision });
        continue;
      }
      const own = (
        await nominations(this.prisma, {
          tenantId: actor.tenantId,
          organizationId,
          family,
          personId: actor.principalId,
          at,
        })
      ).find((row) => row.granted_by !== actor.principalId);
      if (own)
        authority.push({ family, grant_id: own.id, version: own.version });
    }
    if (authority.length === 0) {
      const named = refused.find((r) => r.decision === 'APPROVER_NOT_NAMED');
      await this.approver.requireNamedApprover(
        organizationId,
        (named ?? refused[0])?.family ?? FAMILIES[0],
        actor.principalId,
      );
      authorityDenied();
    }
    return authority;
  }
}
