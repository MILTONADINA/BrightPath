import { Injectable } from '@nestjs/common';
import { logicalRequestDigest } from '../common/graph-locale-policy-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import {
  NEUTRAL_RIGHTS_RECEIPT,
  type LocalePolicyOpenRightsCaseDto,
  type LocalePolicyRightsReceiptDto,
} from './dto/locale-policy-rights.dto';
import { writeLocalePolicyAudit } from './locale-policy-audit.helper';
import {
  localePolicyDigest,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import { LocalePolicyRightsAuthorityService } from './locale-policy-rights-authority.service';
import {
  attemptAuthority,
  intakeCaseState,
  resolveSubjectRef,
  schoolInTenant,
} from './locale-policy-rights-intake.helper';

/**
 * BP-RIGHTS-INTAKE-001 (US-24.3, FR-015). Opens or reconciles exactly one case
 * per logical request (tenant, school, right, normalised subject identifier),
 * whoever submits it, and always answers the same neutral receipt: existing,
 * absent, cross-tenant, impostor and unauthorized requesters are
 * indistinguishable to the caller (SC-003). The deadline clock origin is the
 * server time of the first attempt; the deadline itself is a reference into the
 * jurisdiction's approved matrix, never a number defined here (FR-010).
 *
 * Disabled in V1 (LB-08-RIGHTS-MANUAL): the route is behind the release
 * admission guard and has no reachable success path until a profile admits it.
 */
@Injectable()
export class LocalePolicyRightsIntakeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: LocalePolicyRightsAuthorityService,
  ) {}

  async open(
    principal: { tenantId: string; actorId: string },
    dto: LocalePolicyOpenRightsCaseDto,
  ): Promise<LocalePolicyRightsReceiptDto> {
    const { tenantId, actorId } = principal;
    const org = dto.organization_id;
    if (!(await schoolInTenant(this.prisma, tenantId, org)))
      return { ...NEUTRAL_RIGHTS_RECEIPT };
    await this.prisma.$transaction(async (tx) =>
      runWithLocalePolicyIntent(
        tx,
        {
          tenantId,
          organizationId: org,
          actorId,
          operation: 'PRIVACY_RIGHTS_CASE_OPEN',
          intentId: dto.intent_id,
          digest: localePolicyDigest('PRIVACY_RIGHTS_CASE_OPEN', org, {
            ...dto,
          }),
        },
        async () => {
          const subjectRef = await resolveSubjectRef(
            tx,
            tenantId,
            org,
            dto.subject_identifier,
          );
          const verified = await this.authority.verify({
            tenantId,
            organizationId: org,
            requesterId: actorId,
            requesterKind: dto.requester_kind,
            subjectRef,
          });
          const authority = attemptAuthority(subjectRef, verified);
          const profile = await resolveJurisdiction(tx, tenantId);
          const digest = logicalRequestDigest({
            tenantId,
            organizationId: org,
            rightKind: dto.right_kind,
            subjectIdentifier: dto.subject_identifier,
          });
          const existing = await tx.privacy_rights_cases.findUnique({
            where: {
              tenant_id_logical_request_digest: {
                tenant_id: tenantId,
                logical_request_digest: digest,
              },
            },
            select: { id: true, any_verified: true },
          });
          const anyVerified =
            (existing?.any_verified ?? false) || authority === 'verified';
          const state = intakeCaseState({
            subjectResolved: subjectRef !== null,
            anyVerified,
            jurisdictionConfigured: profile !== null,
          });
          if (existing) {
            await tx.privacy_rights_cases.updateMany({
              where: {
                id: existing.id,
                tenant_id: tenantId,
                organization_id: org,
              },
              data: { any_verified: anyVerified, state },
            });
          }
          const caseId = existing
            ? existing.id
            : (
                await tx.privacy_rights_cases.create({
                  data: {
                    tenant_id: tenantId,
                    organization_id: org,
                    subject_ref: subjectRef,
                    right_kind: dto.right_kind,
                    logical_request_digest: digest,
                    clock_origin: new Date(),
                    matrix_version: profile?.matrix_version ?? null,
                    deadline_policy_ref:
                      profile?.rights_deadline_policy_ref ?? null,
                    any_verified: anyVerified,
                    state,
                  },
                  select: { id: true },
                })
              ).id;
          await tx.privacy_rights_case_requests.create({
            data: {
              tenant_id: tenantId,
              organization_id: org,
              case_id: caseId,
              requester_id: actorId,
              requester_kind: dto.requester_kind,
              channel: dto.channel,
              authority_state: authority,
              authority_evidence_ref: dto.authority_evidence_ref ?? null,
            },
          });
          await writeLocalePolicyAudit(tx, {
            tenantId,
            organizationId: org,
            actorId,
            event: existing ? 'privacy.case.reconciled' : 'privacy.case.opened',
            resourceType: 'privacy_rights_case',
            resourceId: caseId,
            changes: { state, authority_state: authority },
          });
          return { ...NEUTRAL_RIGHTS_RECEIPT };
        },
      ),
    );
    return { ...NEUTRAL_RIGHTS_RECEIPT };
  }
}
