import { Injectable } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  EmploymentLinkageConfirmDto,
  EmploymentLinkageProposalListQueryDto,
  EmploymentLinkageProposeDto,
} from './dto/employment-linkage-proposal.dto';
import {
  employmentNotFound,
  type EmploymentTx,
  mapEmploymentWriteError,
  SERIALIZABLE,
} from './employment-relationships.helper';
import { confirmIn, proposeIn } from './employment-linkage-proposal.helper';
import { staffNames } from './employment-staff-names.helper';
import type { EmploymentActor } from './employment-write-fence.helper';

const PAGE = 100;

/** Feature 17 CAP-LINK-WRITE: two staff records of one person, two people. */
@Injectable()
export class EmploymentLinkageProposalService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    organizationId: string,
    query: EmploymentLinkageProposalListQueryDto,
  ) {
    if (!scopeCoversOrganization(scope, organizationId))
      throw employmentNotFound();
    const found = await this.prisma.hr_linkage_proposals.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const rows = found.slice(0, PAGE);
    const name = await staffNames(
      this.prisma,
      tenantId,
      organizationId,
      rows.flatMap((row) => [row.left_staff_id, row.right_staff_id]),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: rows.map((row) => ({
        id: row.id,
        left_staff_id: row.left_staff_id,
        right_staff_id: row.right_staff_id,
        left_name: name(row.left_staff_id),
        right_name: name(row.right_staff_id),
        proof_class: row.proof_class,
        version: row.version,
        state: row.state,
        can_confirm: row.state === 'proposed' && !row.authors.includes(actorId),
      })),
      next_cursor: found.length > PAGE ? (rows.at(-1)?.id ?? null) : null,
    };
  }

  propose(
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    organizationId: string,
    dto: EmploymentLinkageProposeDto,
  ) {
    return this.write((tx) => proposeIn(tx, actor, scope, organizationId, dto));
  }

  confirm(
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    proposalId: string,
    dto: EmploymentLinkageConfirmDto,
  ) {
    return this.write((tx) => confirmIn(tx, actor, scope, proposalId, dto));
  }

  private async write<T>(work: (tx: EmploymentTx) => Promise<T>) {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }
}
