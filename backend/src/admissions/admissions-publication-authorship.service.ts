import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  activePerson,
  schoolMember,
} from '../approver-grants/approver-grants-read.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import {
  AdmissionPolicyAuthorship,
  policyContent,
  validateAuthorship,
} from './admissions-policy-publication-input.helper';
import {
  publicationNotFound,
  PublicationRequest,
} from './admissions-publication-grant.helper';
import { replayAuthorship } from './admissions-publication-authorship.helper';

/**
 * Records who authored a set of admission policy values, from the author's own
 * authenticated request (feature 04 FR-023). The record grants nothing and no
 * dependent operation reads it: only publication by a school-named approver,
 * who is not an author, produces a version. Append-only; no route calls it yet.
 */
@Injectable({ scope: Scope.REQUEST })
export class AdmissionsPublicationAuthorshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(REQUEST) private readonly request: PublicationRequest,
  ) {}

  async record(dto: AdmissionPolicyAuthorship) {
    validateAuthorship(dto);
    const user = this.request.user;
    const tenantId = user?.tenant_id;
    const authorId = user?.sub;
    if (!tenantId || !authorId || user.actorSub || user.impersonationSessionId)
      publicationNotFound();
    const scope = {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
    };
    return this.prisma.$transaction(
      async (tx) => {
        // The publication's school lock: one order for records and versions.
        const school = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.organizations
        WHERE tenant_id = ${tenantId}::uuid AND id = ${dto.organization_id}::uuid
          AND type = 'school' AND is_active IS NOT FALSE AND archived_at IS NULL
        FOR UPDATE`;
        if (
          school.length !== 1 ||
          !(await activePerson(tx, tenantId, authorId)) ||
          !(await schoolMember(tx, tenantId, dto.organization_id, authorId))
        )
          publicationNotFound();
        const prior = await tx.admission_publication_authorships.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        });
        if (prior) return replayAuthorship(prior, authorId, dto);
        const row = await tx.admission_publication_authorships.create({
          data: {
            ...scope,
            kind: dto.kind,
            content: policyContent(dto),
            authored_by: authorId,
            intent_id: dto.intent_id,
          },
        });
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            schoolId: dto.organization_id,
            userId: authorId,
            action: 'CREATE',
            resourceType: 'AdmissionPolicyAuthorship',
            resourceId: row.id,
            changes: { kind: dto.kind },
          },
          'ADMISSION_POLICY_AUTHORED',
        );
        return row;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}
