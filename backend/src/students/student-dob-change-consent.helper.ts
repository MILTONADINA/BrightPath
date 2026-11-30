import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import type { ChildConsentSubject } from './child-consent-subject.types';

const REASON_MAX = 500;

/** What the audit row records about a date-of-birth change: ids and reason, never the dates. */
export interface DobChangeEvidence {
  reason: string;
  parentalConsentId: string | null;
  consentBasis: string | null;
}

export function requireDobChangeReason(reason: string | undefined): string {
  const text = reason?.trim() ?? '';
  if (!text) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'date_of_birth_change_reason is required when the date of birth changes',
    );
  }
  return text.slice(0, REASON_MAX);
}

async function guardianSubject(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  newDateOfBirth: string,
): Promise<ChildConsentSubject> {
  const links = await tx.student_guardians.findMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      guardians: { is: { tenant_id: tenantId } },
    },
    select: {
      guardians: {
        select: {
          first_name: true,
          last_name: true,
          phone_primary: true,
          email: true,
        },
      },
    },
    take: 50,
  });
  const people = links.map((l) => l.guardians);
  const best =
    people.find(
      (g) => (g.first_name || g.last_name) && (g.email || g.phone_primary),
    ) ?? people[0];
  return {
    date_of_birth: newDateOfBirth,
    guardian_first_name: best?.first_name,
    guardian_last_name: best?.last_name,
    guardian_email: best?.email ?? undefined,
    guardian_phone: best?.phone_primary,
  };
}

async function assertCitedConsent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  consentId: string | undefined,
): Promise<string> {
  const consent = consentId
    ? await tx.parental_consents.findFirst({
        where: {
          id: consentId,
          tenant_id: tenantId,
          student_id: studentId,
          consent_type: 'verifiable_parental_consent',
          granted: true,
        },
        select: { id: true },
      })
    : null;
  if (!consent) {
    throw new DomainException(
      ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED,
      "The tenant's child-consent policy requires a granted verifiable parental consent record for this student; cite it as parental_consent_id.",
      { studentId },
    );
  }
  return consent.id;
}

/**
 * A date-of-birth change follows the tenant's child-consent policy exactly as
 * collection does (enforceAtCreation): a new date that makes the student a
 * minor is refused when the policy cannot hold it, and under verifiable
 * parental consent the change must cite a granted consent record of this
 * student. Runs inside the update's transaction, tenant-predicated.
 */
export async function enforceDobChangeConsent(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  params: {
    tenantId: string;
    studentId: string;
    newDateOfBirth: string;
    reason: string;
    parentalConsentId: string | undefined;
  },
): Promise<DobChangeEvidence> {
  const { tenantId, studentId, newDateOfBirth, reason } = params;
  const consent = new ChildConsentPolicyService(prisma);
  const policy = await consent.getPolicy(tenantId, tx);
  const none = { reason, parentalConsentId: null, consentBasis: null };
  if (!policy.enabled) return none;
  const subject = await guardianSubject(
    tx,
    tenantId,
    studentId,
    newDateOfBirth,
  );
  const { isMinor } = consent.enforceAtCreation(subject, policy);
  if (!isMinor || policy.consentBasis !== 'verifiable_parental_consent') {
    return { ...none, consentBasis: isMinor ? policy.consentBasis : null };
  }
  return {
    reason,
    consentBasis: policy.consentBasis,
    parentalConsentId: await assertCitedConsent(
      tx,
      tenantId,
      studentId,
      params.parentalConsentId,
    ),
  };
}
