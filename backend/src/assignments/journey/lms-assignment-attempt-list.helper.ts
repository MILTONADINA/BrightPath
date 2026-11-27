import { PrismaService } from '../../prisma/prisma.service';
import {
  type JourneyAssignmentScope,
  journeyPageSize,
} from '../lms-assignment-journey.helper';
import { attemptBody, attemptFacts } from './lms-assignment-attempt.helper';
import type { LmsJourneyFileStatePort } from './lms-assignment-file-state.port';

/**
 * US-64.2: the learner's own feature 65 attempts, each with its current file state shown as a
 * file state. A file that is transferring, scanning or quarantined never makes an attempt read
 * as submitted.
 */
export async function listLearnerAttempts(
  prisma: PrismaService,
  files: LmsJourneyFileStatePort,
  input: {
    scope: JourneyAssignmentScope;
    studentId: string;
    principalId: string;
    limit?: number;
    cursor?: string;
  },
) {
  const { scope } = input;
  const take = journeyPageSize(input.limit);
  const rows = await prisma.lms_assignment_attempts.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
      student_id: input.studentId,
      ...(input.cursor ? { id: { gt: input.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
    select: { id: true, attempt_no: true, state: true },
  });
  const page = rows.slice(0, take);
  const facts = await Promise.all(
    page.map((row) => attemptFacts(prisma, scope, row.id)),
  );
  const fileIds = facts.flatMap((f) => (f.fileId ? [f.fileId] : []));
  const states = fileIds.length
    ? await files.statesFor({
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        ownerPrincipalId: input.principalId,
        fileIds,
      })
    : new Map<string, string>();
  const data = page.map((row, i) => ({
    ...attemptBody(row, facts[i]),
    files: facts[i].fileId
      ? [
          {
            fileId: facts[i].fileId,
            state: states.get(facts[i].fileId as string) ?? 'UNKNOWN',
          },
        ]
      : [],
  }));
  return {
    data,
    nextCursor: rows.length > take ? page[page.length - 1].id : null,
  };
}
