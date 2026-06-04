import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/** Legal basis a tenant relies on to process a minor's personal data. */
export type ConsentBasis =
  | 'school_authorization' // school acts under a data-processing agreement
  | 'verifiable_parental_consent'; // COPPA-style verifiable parental consent

/**
 * Per-tenant child-data-protection policy (COPPA / GDPR-K aligned). Stored in
 * `tenant_settings` under the `child_consent_policy` category. Enforcement is
 * OPT-IN: when no row exists the policy is disabled, so existing tenants keep
 * their current behaviour until they deliberately turn it on.
 */
export interface ChildConsentPolicy {
  enabled: boolean;
  /** A student younger than this (in years) is treated as a minor. */
  minorAgeThreshold: number;
  consentBasis: ConsentBasis;
  /** A minor may not be enrolled without a named guardian + contact channel. */
  requireGuardianForMinor: boolean;
}

export const CHILD_CONSENT_SETTING_CATEGORY = 'child_consent_policy';

export const DEFAULT_CHILD_CONSENT_POLICY: ChildConsentPolicy = {
  enabled: false,
  minorAgeThreshold: 13, // COPPA: a "child" is under 13
  consentBasis: 'school_authorization',
  requireGuardianForMinor: true,
};

function clampInt(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = Math.trunc(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

@Injectable()
export class ChildConsentPolicyService {
  constructor(private prisma: PrismaService) {}

  /** Resolve a tenant's policy, merged over safe defaults (never throws). */
  async getPolicy(tenantId: string): Promise<ChildConsentPolicy> {
    const row = await this.prisma.tenant_settings.findFirst({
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
      select: { id: true, settings: true },
    });
    const merged = {
      ...((existing?.settings as Record<string, unknown>) ?? {}),
      ...patch,
    } as Prisma.InputJsonValue;
    if (existing) {
      await this.prisma.tenant_settings.update({
        where: { id: existing.id },
        data: { settings: merged },
      });
    } else {
      await this.prisma.tenant_settings.create({
        data: {
          tenant_id: tenantId,
          setting_category: CHILD_CONSENT_SETTING_CATEGORY,
          settings: merged,
        },
      });
    }
    return this.getPolicy(tenantId);
  }

  /** Whole-years age at "now"; isMinor relative to the policy threshold. */
  assessMinor(
    dateOfBirth: string,
    policy: ChildConsentPolicy,
  ): { age: number; isMinor: boolean } {
    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) return { age: NaN, isMinor: false };
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return { age, isMinor: age < policy.minorAgeThreshold };
  }

  /**
   * Gate enrollment of a minor (throws 422 when the policy is unmet). Pure —
   * no DB; call before the write. Returns the assessment so the caller can
   * record the consent basis after the student row exists.
   */
  enforceAtCreation(
    data: CreateStudentDto,
    policy: ChildConsentPolicy,
  ): { age: number; isMinor: boolean } {
    const assessment = this.assessMinor(data.date_of_birth, policy);
    if (!policy.enabled || !assessment.isMinor) return assessment;

    const hasGuardianName = Boolean(
      data.guardian_first_name && data.guardian_last_name,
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
    await tx.parental_consents.create({
      data: {
        tenant_id: tenantId,
        student_id: studentId,
        parent_id: null,
        consent_type: policy.consentBasis,
        granted: true,
        granted_at: new Date(),
        notes: JSON.stringify({
          basis: policy.consentBasis,
          minor_age_threshold: policy.minorAgeThreshold,
          age_at_enrollment: age,
          recorded_by: recordedBy,
          source: 'student_creation',
        }),
      },
    });
  }
}
