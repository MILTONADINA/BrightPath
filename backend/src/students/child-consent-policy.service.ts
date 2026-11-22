import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import { CreateStudentDto } from './dto/create-student.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Prisma } from '@prisma/client';
import {
  ChildConsentPolicy,
  ConsentBasis,
  CHILD_CONSENT_SETTING_CATEGORY,
  clampInt,
} from './child-consent-policy.types';

type Tx = Prisma.TransactionClient;
type PolicyReader = Pick<PrismaService, 'tenant_settings'>;

/**
 * The fields the policy gate reads. Every learner-creating path supplies them
 * (a path that collects no guardian simply omits the guardian fields, which a
 * consent-enabled tenant then refuses for a minor).
 */
export type ChildConsentSubject = Pick<
  CreateStudentDto,
  | 'date_of_birth'
  | 'guardian_first_name'
  | 'guardian_last_name'
  | 'guardian_email'
  | 'guardian_phone'
>;

// Types, defaults and clampInt live in child-consent-policy.types.ts (keeps this
// service under the god-file line limit). Re-exported so existing imports of
// ChildConsentPolicy/ConsentBasis from this module keep resolving.
export type { ChildConsentPolicy, ConsentBasis };
export {
  DEFAULT_CHILD_CONSENT_POLICY,
  CHILD_CONSENT_SETTING_CATEGORY,
} from './child-consent-policy.types';

@Injectable()
export class ChildConsentPolicyService {
  constructor(private prisma: PrismaService) {}

  /** Resolve a tenant's policy, merged over safe defaults (never throws). */
  async getPolicy(
    tenantId: string,
    reader: PolicyReader = this.prisma,
  ): Promise<ChildConsentPolicy> {
    const row = await reader.tenant_settings.findFirst({
      where: {
        tenant_id: tenantId,
        setting_category: CHILD_CONSENT_SETTING_CATEGORY,
      },
      select: { settings: true },
    });
    const raw = (row?.settings ?? {}) as Record<string, unknown>;
    return {
      enabled: raw.enabled === true,
      minorAgeThreshold: clampInt(raw.minor_age_threshold, 1, 21, 13),
      consentBasis:
        raw.consent_basis === 'verifiable_parental_consent'
          ? 'verifiable_parental_consent'
          : 'school_authorization',
      // default true — only an explicit `false` relaxes the guardian rule
      requireGuardianForMinor: raw.require_guardian_for_minor !== false,
    };
  }

  /** Upsert the tenant's policy (admin config); merges over stored values and
   *  returns the canonical, clamped policy. */
  async updatePolicy(
    tenantId: string,
    updates: Partial<{
      enabled: boolean;
      minor_age_threshold: number;
      consent_basis: ConsentBasis;
      require_guardian_for_minor: boolean;
    }>,
  ): Promise<ChildConsentPolicy> {
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(updates)) {
      if (v !== undefined) patch[k] = v;
    }
    const existing = await this.prisma.tenant_settings.findFirst({
      where: {
        tenant_id: tenantId,
        setting_category: CHILD_CONSENT_SETTING_CATEGORY,
      },
      select: { id: true },
    });
    if (existing) {
      // Merge ONLY the changed policy keys atomically so a concurrent save of a
      // different key is preserved rather than clobbered by a stale whole-column
      // read-modify-write.
      await mergeJsonbColumn(this.prisma, {
        table: 'tenant_settings',
        column: 'settings',
        id: existing.id,
        tenantId,
        patch,
      });
    } else {
      await this.prisma.tenant_settings.create({
        data: {
          tenant_id: tenantId,
          setting_category: CHILD_CONSENT_SETTING_CATEGORY,
          settings: patch as Prisma.InputJsonValue,
        },
      });
    }
    return this.getPolicy(tenantId);
  }

  /**
   * Whole-years age at "now"; isMinor relative to the policy threshold.
   * INV-TIME-001: date_of_birth is a @db.Date stored at UTC midnight, so both
   * the birth day and today are read with UTC getters. Host-local getters made
   * the same date classify differently under a different server zone.
   */
  assessMinor(
    dateOfBirth: string,
    policy: ChildConsentPolicy,
  ): { age: number; isMinor: boolean } {
    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) return { age: NaN, isMinor: false };
    const now = new Date();
    let age = now.getUTCFullYear() - dob.getUTCFullYear();
    const m = now.getUTCMonth() - dob.getUTCMonth();
    if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
    return { age, isMinor: age < policy.minorAgeThreshold };
  }

  /**
   * Gate enrollment of a minor (throws 422 when the policy is unmet). Pure —
   * no DB; call before the write. Returns the assessment so the caller can
   * record the consent basis after the student row exists.
   */
  enforceAtCreation(
    data: ChildConsentSubject,
    policy: ChildConsentPolicy,
  ): { age: number; isMinor: boolean } {
    const assessment = this.assessMinor(data.date_of_birth, policy);
    if (!policy.enabled || !assessment.isMinor) return assessment;

    // FR-016: a single-part guardian name is a name.
    const hasGuardianName = Boolean(
      data.guardian_first_name?.trim() || data.guardian_last_name?.trim(),
    );
    const hasGuardianContact = Boolean(
      data.guardian_email || data.guardian_phone,
    );

    if (
      policy.requireGuardianForMinor &&
      !(hasGuardianName && hasGuardianContact)
    ) {
      throw new DomainException(
        ErrorCode.STUDENT_MINOR_GUARDIAN_REQUIRED,
        `A guardian with a contact channel is required to enroll a student under ${policy.minorAgeThreshold}.`,
        { age: assessment.age, threshold: policy.minorAgeThreshold },
      );
    }
    if (
      policy.consentBasis === 'verifiable_parental_consent' &&
      !hasGuardianContact
    ) {
      throw new DomainException(
        ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED,
        'Verifiable parental consent requires a guardian email or phone to reach the parent.',
        { age: assessment.age, threshold: policy.minorAgeThreshold },
      );
    }
    return assessment;
  }

  /**
   * Record the legal-basis row documenting that this minor's data is processed
   * under the tenant's declared basis (audit trail). parent_id is left null —
   * the guardian linkage lives in student_guardians; parent_id FKs profiles
   * (a parent portal account), which rarely exists at enrollment time.
   */
  async recordConsent(
    tx: Tx,
    params: {
      tenantId: string;
      studentId: string;
      policy: ChildConsentPolicy;
      age: number;
      recordedBy: string;
    },
  ): Promise<void> {
    const { tenantId, studentId, policy, age, recordedBy } = params;
    const granted = policy.consentBasis === 'school_authorization';
    await tx.parental_consents.create({
      data: {
        tenant_id: tenantId,
        student_id: studentId,
        parent_id: null,
        consent_type: policy.consentBasis,
        granted,
        granted_at: granted ? new Date() : null,
        notes: JSON.stringify({
          basis: policy.consentBasis,
          minor_age_threshold: policy.minorAgeThreshold,
          age_at_enrollment: age,
          recorded_by: recordedBy,
          source: 'student_creation',
          status: granted ? 'granted' : 'pending_verification',
        }),
      },
    });
  }
}
