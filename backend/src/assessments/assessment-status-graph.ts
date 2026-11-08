import { BadRequestException, ForbiddenException } from '@nestjs/common';

/**
 * INV-AUTHZ-023: the single assessment status graph. Every authoritative status
 * writer (the generic transition, update()'s status path and the grades-workflow
 * status flip) checks its edge here, so the paths cannot drift apart.
 *
 * PREDECESSORS[target] lists the only source states from which `target` is
 * reachable through a generic transition. A null status is treated as draft.
 *  - verified is reachable only from published;
 *  - released is reachable only from verified (the exam-officer release), and
 *    released is terminal;
 *  - entering verified/released and leaving verified are privileged-only.
 * draft, published and submitted move freely among themselves, as before.
 */
const PREDECESSORS: Readonly<Record<string, readonly string[]>> = {
  draft: ['published', 'submitted', 'verified'],
  published: ['draft', 'submitted', 'verified'],
  submitted: ['draft', 'published'],
  verified: ['published'],
  released: ['verified'],
};

/** Approval states a non-privileged caller may not delete (delete path). */
export const APPROVAL_LOCKED_STATUSES: readonly string[] = [
  'verified',
  'released',
];

export function normalizeAssessmentStatus(
  status: string | null | undefined,
): string {
  return status ?? 'draft';
}

/**
 * Throw unless moving `current` -> `target` is an edge of the graph. A
 * same-state write is not a transition and always passes here.
 */
export function assertAssessmentStatusEdge(args: {
  current: string | null | undefined;
  target: string;
  privileged: boolean;
}): void {
  const { target, privileged } = args;
  const current = normalizeAssessmentStatus(args.current);
  if (current === target) return;
  if (!privileged && (target === 'verified' || target === 'released')) {
    throw new ForbiddenException(
      'Only HOD/exam-officer/admin may verify or release an assessment; use the approval workflow',
    );
  }
  if (!privileged && current === 'verified') {
    throw new ForbiddenException(
      'Only HOD/exam-officer/admin may change a verified assessment; use the approval workflow',
    );
  }
  if (!(PREDECESSORS[target] ?? []).includes(current)) {
    throw new BadRequestException(
      `Invalid assessment status transition: ${current} → ${target}`,
    );
  }
}
