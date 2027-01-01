/**
 * Feature 31 US-31.8: who of a run may receive it, read at the moment of use.
 * A guardian needs a live, undisputed relationship with the learner, an account
 * and a granted consent; a consent never answered counts as not given.
 */
import { createHash } from 'crypto';
import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export const REPORT_CARD_CONSENT = 'report_card_delivery';
/** A run larger than a class section can be is refused, never cut short. */
const RUN_BOUND = 1000;

export interface RunScope {
  tenantId: string;
  organizationId: string;
  termId: string;
  classSectionId: string;
}

export interface CurrentIssue {
  id: string;
  student_id: string;
}

/** The run's current published issues (superseded ones left out) and version. */
export async function readRun(tx: Prisma.TransactionClient, scope: RunScope) {
  const rows = await tx.report_card_issues.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      term_id: scope.termId,
      class_section_id: scope.classSectionId,
      publication_state: 'PUBLISHED',
    },
    select: { id: true, student_id: true, supersedes_id: true },
    orderBy: [{ student_id: 'asc' }, { id: 'asc' }],
    take: RUN_BOUND + 1,
  });
  if (rows.length === 0)
    throw new NotFoundException({ code: 'REPORT_CARD_RUN_NOT_FOUND' });
  if (rows.length > RUN_BOUND)
    throw new UnprocessableEntityException({
      code: 'REPORT_CARD_RUN_TOO_LARGE',
    });
  const replaced = new Set(rows.map((r) => r.supersedes_id));
  const issues: CurrentIssue[] = rows.filter((r) => !replaced.has(r.id));
  const version = createHash('sha256')
    .update(
      issues
        .map((r) => r.id)
        .sort()
        .join('\n'),
    )
    .digest('hex');
  return { issues, version };
}

export interface GuardianLine {
  guardian_id: string;
  name: string;
  receives: boolean;
  reason: string | null;
}

export interface LearnerLine {
  student_id: string;
  issue_id: string;
  name: string | null;
  admission_number: string | null;
  reason: string | null;
  guardians: GuardianLine[];
}

const LIVE = new Set(['active', 'narrowed']);

export async function readRecipients(
  tx: Prisma.TransactionClient,
  scope: RunScope,
  issues: CurrentIssue[],
  now: Date,
): Promise<LearnerLine[]> {
  const tenant_id = scope.tenantId;
  const ids = issues.map((i) => i.student_id);
  const students = await tx.students.findMany({
    where: {
      tenant_id,
      organization_id: scope.organizationId,
      id: { in: ids },
      deleted_at: null,
    },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
    },
    take: ids.length,
  });
  const links = await tx.learner_relationships.findMany({
    where: {
      tenant_id,
      organization_id: scope.organizationId,
      learner_id: { in: ids },
      purpose: 'guardian',
      party_type: 'guardian',
    },
    select: {
      learner_id: true,
      party_id: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
  });
  const guardians = await tx.guardians.findMany({
    where: {
      tenant_id,
      id: { in: [...new Set(links.map((l) => l.party_id))] },
    },
    select: { id: true, user_id: true, first_name: true, last_name: true },
  });
  const consents = await tx.parental_consents.findMany({
    where: {
      tenant_id,
      student_id: { in: ids },
      consent_type: REPORT_CARD_CONSENT,
    },
    select: { student_id: true, parent_id: true, granted: true },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
  });
  const latest = new Map(
    consents.map((c) => [`${c.student_id}:${c.parent_id}`, c.granted]),
  );
  return issues.map(({ id, student_id }) => {
    const student = students.find((s) => s.id === student_id);
    if (!student)
      return {
        student_id,
        issue_id: id,
        name: null,
        admission_number: null,
        reason: 'learner_not_on_roll',
        guardians: [],
      };
    const own = links.filter((l) => l.learner_id === student_id);
    const lines = [...new Set(own.map((l) => l.party_id))].map((partyId) => {
      const rows = own.filter((l) => l.party_id === partyId);
      const guardian = guardians.find((g) => g.id === partyId);
      const live = rows.some(
        (l) =>
          LIVE.has(l.state) &&
          l.effective_from <= now &&
          (l.effective_to === null || l.effective_to > now),
      );
      const reason = rows.some((l) => l.state === 'disputed')
        ? 'link_disputed'
        : !live || !guardian
          ? 'link_not_live'
          : !guardian.user_id
            ? 'no_account'
            : latest.get(`${student_id}:${guardian.user_id}`) !== true
              ? 'no_consent'
              : null;
      return {
        guardian_id: partyId,
        name: guardian ? `${guardian.first_name} ${guardian.last_name}` : '',
        receives: reason === null,
        reason,
      };
    });
    return {
      student_id,
      issue_id: id,
      name: `${student.first_name} ${student.last_name}`,
      admission_number: student.admission_number,
      reason: lines.some((g) => g.receives)
        ? null
        : lines.length === 0
          ? 'no_guardian_link'
          : 'no_eligible_guardian',
      guardians: lines,
    };
  });
}

/** True when the person is a guardian of any learner in the run. */
export async function isGuardianInRun(
  tx: Prisma.TransactionClient,
  scope: RunScope,
  issues: CurrentIssue[],
  actorId: string,
): Promise<boolean> {
  const own = await tx.guardians.findMany({
    where: { tenant_id: scope.tenantId, user_id: actorId },
    select: { id: true },
    take: 20,
  });
  if (own.length === 0) return false;
  const studentIds = issues.map((i) => i.student_id);
  const guardianIds = own.map((g) => g.id);
  const link = await tx.learner_relationships.findFirst({
    where: {
      tenant_id: scope.tenantId,
      learner_id: { in: studentIds },
      party_type: 'guardian',
      party_id: { in: guardianIds },
    },
    select: { id: true },
  });
  if (link) return true;
  const legacy = await tx.student_guardians.findFirst({
    where: {
      tenant_id: scope.tenantId,
      student_id: { in: studentIds },
      guardian_id: { in: guardianIds },
    },
    select: { id: true },
  });
  return legacy !== null;
}
