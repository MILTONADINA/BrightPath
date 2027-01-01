import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  GUARDIAN_PATH_PROJECTION,
  PAYER_PATH_PROJECTION,
  learnerPathAllowed,
} from '../../identity/learner-relationship-path-narrowing.helper';
import { identityRelationshipsEnabled } from '../../identity/learner-relationship-live-set.helper';
import { isLiveLearner } from './live-learner';
import { parentPayerObligationView } from '../../parents/parents-live-learners.helper';
import type {
  RelationshipReadAudience,
  RelationshipReadPurpose,
} from './relationship-read-purposes.decorator';

/**
 * Feature 21 FR-012/FR-021, US-21.9 (BP-PAYER-LINK-001-P-02/P-03 of the P3
 * matrix): decide, on the server, whether a learner-only caller may read one
 * finance learner record, and under which purpose.
 *
 * - flag `identity.relationships` OFF: the legacy `student_guardians` link is
 *   the only relationship source, so only the `guardian` purpose can admit and
 *   the answer is byte-for-byte the legacy decision.
 * - flag ON: a live (active/narrowed, inside its effective interval, same
 *   tenant and learner's own school) relationship decides. `payer` yields only
 *   that payer's delegated obligations; a guardian, sponsor, pickup or
 *   emergency-contact relationship never satisfies `payer` and vice versa
 *   (PURPOSE_PROJECTIONS).
 *
 * A LIVE learner reading their own record keeps the self branch (FR-103). Anything else,
 * including a learner in another tenant or another school leaf, is refused.
 */

export interface RelationshipReadInput {
  userId: string;
  tenantId: string;
  studentId: string;
  purposes: readonly RelationshipReadPurpose[];
  env?: Readonly<Record<string, string | undefined>>;
}

export interface RelationshipReadDecision {
  /** null means refused. */
  audience: RelationshipReadAudience | null;
  /** Leaf school of the target learner, when the record is readable. */
  organizationId: string | null;
}

type RelationshipReadReader = Pick<
  Prisma.TransactionClient,
  'students' | 'guardians' | 'learner_relationships' | 'organizations'
>;

type PayerObligationReader = RelationshipReadReader &
  Pick<Prisma.TransactionClient, 'invoices'>;

const DENIED: RelationshipReadDecision = {
  audience: null,
  organizationId: null,
};

/** The only purposes each projection may unlock, in admission order. */
const PROJECTION_FOR_PURPOSE = {
  guardian: GUARDIAN_PATH_PROJECTION,
  payer: PAYER_PATH_PROJECTION,
} as const;

export async function decideRelationshipRead(
  reader: RelationshipReadReader,
  input: RelationshipReadInput,
): Promise<RelationshipReadDecision> {
  const env = input.env ?? process.env;
  if (!input.userId || !input.tenantId || !input.studentId) return DENIED;

  // The learner row is the tenant/school authority. An unknown id and another
  // tenant's id answer identically (no cross-tenant oracle, FR-001).
  const student = await reader.students.findFirst({
    where: { id: input.studentId, tenant_id: input.tenantId },
    select: {
      id: true,
      organization_id: true,
      profile_id: true,
      deleted_at: true,
      current_status: true,
    },
  });
  if (!student) return DENIED;

  const organizationId = student.organization_id;
  if (student.profile_id === input.userId) {
    // FR-103: a departed learner is refused, not re-decided as a guardian.
    return isLiveLearner(student)
      ? { audience: 'self', organizationId }
      : DENIED;
  }

  if (!identityRelationshipsEnabled(env)) {
    // Legacy source only: student_guardians. A payer with no guardian link is
    // refused while the live relationship model is off, exactly as today.
    if (!input.purposes.includes('guardian')) return DENIED;
    const linked = await reader.guardians.findFirst({
      where: {
        user_id: input.userId,
        tenant_id: input.tenantId,
        student_guardians: {
          some: {
            student_id: input.studentId,
            tenant_id: input.tenantId,
          },
        },
      },
      select: { id: true },
    });
    return linked ? { audience: 'guardian', organizationId } : DENIED;
  }

  if (!organizationId) return DENIED;
  // Every check carries the tenant AND the learner's own school predicate, and
  // is re-evaluated from the live table on every request (FR-012): a revoked,
  // disputed, expired or superseded relationship is refused by the next call.
  for (const purpose of input.purposes) {
    const allowed = await learnerPathAllowed(
      reader,
      input.tenantId,
      [organizationId],
      input.userId,
      input.studentId,
      PROJECTION_FOR_PURPOSE[purpose],
      { env },
    );
    if (allowed) return { audience: purpose, organizationId };
  }
  return DENIED;
}

/**
 * FR-021 / US-21.9: the exact invoice ids of one payer's delegated obligations
 * for one learner, resolved through the same per-item view the payer read uses.
 * An unanswerable query (no school, flag off, no payer row) is the empty set:
 * no all-students or first-relationship default is ever substituted.
 */
export async function payerDelegatedInvoiceIds(
  reader: PayerObligationReader,
  input: {
    tenantId: string;
    userId: string;
    organizationId: string | null;
    env?: Readonly<Record<string, string | undefined>>;
  },
): Promise<string[]> {
  const env = input.env ?? process.env;
  if (!input.tenantId || !input.userId || !input.organizationId) return [];
  const view = await parentPayerObligationView(
    reader,
    input.tenantId,
    input.userId,
    [input.organizationId],
    {},
    env,
  );
  return [...new Set((view?.items ?? []).map((item) => item.invoice_id))];
}

/** Reader used by the payer-restricted finance reads. */
export type FinancePayerReadReader = Pick<
  PrismaService,
  | 'learner_relationships'
  | 'guardians'
  | 'organizations'
  | 'invoices'
  | 'students'
>;
