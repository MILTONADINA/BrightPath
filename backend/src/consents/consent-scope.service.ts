import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  PrivacyActor,
  auditPrivacy,
  intentConflict,
  isUniqueViolation,
} from '../privacy-rights/privacy-rights-scope.helper';
import {
  CONSENT_AGE_BASIS_RESOLVER,
  ConsentAgeBasisResolver,
} from './consent-age-basis';
import {
  subjectOrganization,
  verifyClaimedAuthority,
} from './consent-authority.helper';
import {
  CONSENT_PURPOSE_REGISTRY,
  ConsentPurposeEntry,
  noticeInForce,
  requirementForOperation,
} from './consent-purpose-registry';
import {
  CONSENT_GRANT_SELECT,
  checkScopedConsent,
  grantScopeWhere,
} from './consent-scope-check.helper';
import {
  assertCandidateValid,
  assertFieldsInPurpose,
  grantView,
  lockGrantKey,
  sameGrantRequest,
} from './consent-scope-grant.helper';
import { withdrawScopedGrant } from './consent-scope-withdraw.helper';
import {
  ConsentScopeCheckDto,
  ConsentScopeGrantDto,
  ConsentScopeWithdrawDto,
} from './dto/consent-scope.dto';

/**
 * Feature 83 FR-007 / US-83.5 (BP-BLUEPRINT-0434-CONSENT-001): specific,
 * versioned, authorised and withdrawable consent grants. Grant and withdrawal
 * are audited in the same transaction; a re-grant for the same subject,
 * purpose and audience supersedes the active grant atomically.
 */
@Injectable()
export class ConsentScopeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONSENT_PURPOSE_REGISTRY)
    private readonly registry: readonly ConsentPurposeEntry[],
    @Inject(CONSENT_AGE_BASIS_RESOLVER)
    private readonly ageBasis: ConsentAgeBasisResolver,
  ) {}

  async grant(actor: PrivacyActor, dto: ConsentScopeGrantDto) {
    // Registry first: an unregistered purpose answers disabled before any read.
    const notice = noticeInForce(this.registry, dto.purpose, dto.audience);
    assertFieldsInPurpose(dto, notice);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const organizationId = await subjectOrganization(
          tx,
          actor,
          dto.subject_kind,
          dto.subject_ref,
          dto.organization_id,
        );
        const { relationshipCurrent } = await verifyClaimedAuthority(
          tx,
          actor,
          dto.authority,
          dto.subject_kind,
          dto.subject_ref,
        );
        const age = await this.ageBasis.resolve({
          tenantId: actor.tenantId,
          organizationId,
          subjectKind: dto.subject_kind,
          subjectRef: dto.subject_ref,
        });
        const now = new Date();
        assertCandidateValid(actor, dto, notice, age, relationshipCurrent, now);
        await lockGrantKey(
          tx,
          actor.tenantId,
          dto.subject_kind,
          dto.subject_ref,
          dto.purpose,
          dto.audience,
        );
        const id = randomUUID();
        const superseded = await tx.consent_scope_grants.updateMany({
          where: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            subject_kind: dto.subject_kind,
            subject_ref: dto.subject_ref,
            purpose: dto.purpose,
            audience: dto.audience,
            withdrawn_at: null,
          },
          data: {
            withdrawn_at: now,
            withdrawn_by: actor.userId,
            superseded_by: id,
            version: { increment: 1 },
          },
        });
        const row = await tx.consent_scope_grants.create({
          data: {
            id,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            subject_kind: dto.subject_kind,
            subject_ref: dto.subject_ref,
            grantor_ref: actor.userId,
            authority: dto.authority,
            age_basis: age.basis,
            // assertCandidateValid refuses a basis without a matrix version.
            age_policy_version: age.policyVersion as string,
            purpose: dto.purpose,
            fields: [...dto.fields],
            audience: dto.audience,
            notice_version: dto.notice_version,
            granted_at: now,
            intent_id: dto.intent_id,
          },
          select: CONSENT_GRANT_SELECT,
        });
        await auditPrivacy(tx, actor, 'consent.granted', 'consent_grant', id, {
          purpose: dto.purpose,
          audience: dto.audience,
          notice_version: dto.notice_version,
          authority: dto.authority,
          superseded: superseded.count,
        });
        return grantView(row);
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const prior = await this.prisma.consent_scope_grants.findFirst({
        where: { ...grantScopeWhere(actor), intent_id: dto.intent_id },
        select: CONSENT_GRANT_SELECT,
      });
      if (!prior) throw err;
      if (!sameGrantRequest(prior, actor, dto)) throw intentConflict();
      return grantView(prior);
    }
  }

  withdraw(actor: PrivacyActor, grantId: string, dto: ConsentScopeWithdrawDto) {
    return this.prisma.$transaction((tx) =>
      withdrawScopedGrant(tx, actor, grantId, dto),
    );
  }

  /** FR-007 consent check path for one consent-dependent operation. */
  async check(actor: PrivacyActor, dto: ConsentScopeCheckDto) {
    const requirement = requirementForOperation(this.registry, dto.operation);
    try {
      const verdict = await checkScopedConsent(
        this.prisma,
        grantScopeWhere(actor),
        { kind: dto.subject_kind, ref: dto.subject_ref },
        requirement,
        new Date(),
      );
      return verdict.valid
        ? { valid: true, code: null }
        : { valid: false, code: verdict.code };
    } catch {
      // Consent store outage fails closed for consent-dependent operations.
      throw new DomainException(
        ErrorCode.CONSENT_STORE_UNAVAILABLE,
        'Consent status is temporarily unavailable',
      );
    }
  }
}
