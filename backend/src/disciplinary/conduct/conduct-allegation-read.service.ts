import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../../common/organization-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import {
  CONDUCT_PARTITIONS,
  ConductPartition,
  ConductReadView,
  projectConductForReader,
} from './conduct-disclosure.policy';
import {
  PurposeGrant,
  resolvePartitionAccess,
} from './conduct-partition-grant.policy';

export interface AllegationReadResult {
  view: ConductReadView;
  granted_partitions: ConductPartition[];
  denied_partitions: ConductPartition[];
}

/**
 * FR-021 / FR-008: reads one allegation disclosing only the partitions the
 * caller holds an exact, current purpose grant for. The allegation and student
 * are predicated on the caller's tenant and the schools the caller holds
 * authority in (ADR-006), so an allegation of another school is the identical
 * 404; grants are predicated on tenant, principal and the allegation's school.
 * A role grants nothing.
 */
@Injectable()
export class ConductAllegationReadService {
  constructor(private readonly prisma: PrismaService) {}

  async readAllegation(
    tenantId: string,
    principalId: string,
    allegationId: string,
  ): Promise<AllegationReadResult> {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      principalId,
      DISCIPLINE_READ_ROLES,
    );
    const allegation = await this.prisma.conduct_allegations.findFirst({
      where: {
        id: allegationId,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: {
        id: true,
        student_id: true,
        organization_id: true,
        learner_status: true,
        narrative: true,
        reporter_user_id: true,
      },
    });
    if (!allegation) throw new NotFoundException('Allegation not found');
    const student = await this.prisma.students.findFirst({
      where: {
        id: allegation.student_id,
        tenant_id: tenantId,
        organization_id: allegation.organization_id,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Allegation not found');

    const grants = await this.prisma.conduct_purpose_grants.findMany({
      where: {
        tenant_id: tenantId,
        principal_id: principalId,
        organization_id: allegation.organization_id,
      },
      select: {
        partition: true,
        principal_id: true,
        tenant_id: true,
        organization_id: true,
        expires_at: true,
      },
      take: 100,
    });

    const decision = resolvePartitionAccess({
      principalId,
      tenantId,
      organizationId: allegation.organization_id,
      requested: [...CONDUCT_PARTITIONS],
      grants: grants.map((g): PurposeGrant => ({
        partition: g.partition as ConductPartition,
        principalId: g.principal_id,
        tenantId: g.tenant_id,
        organizationId: g.organization_id,
        expiresAt: g.expires_at ? g.expires_at.toISOString() : null,
      })),
      at: new Date(),
    });

    // Partitions with no source column on the allegation project empty values.
    const view = projectConductForReader(
      {
        allegationId: allegation.id,
        studentId: allegation.student_id,
        learnerStatus: allegation.learner_status,
        narrative: allegation.narrative,
        reporterUserId: allegation.reporter_user_id,
        witnessNames: [],
        evidenceIds: [],
        safeguardingNote: null,
        outcomeSummary: null,
        appealSummary: null,
      },
      decision.granted,
    );
    return {
      view,
      granted_partitions: decision.granted,
      denied_partitions: decision.denied,
    };
  }
}
