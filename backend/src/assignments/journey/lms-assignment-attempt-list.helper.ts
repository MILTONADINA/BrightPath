import { PrismaService } from '../../prisma/prisma.service';
import {
  type JourneyAssignmentScope,
  journeyPageSize,
} from '../lms-assignment-journey.helper';
import { attemptBody, latestLatenessClassification } from './lms-assignment-attempt.helper';
import type { LmsJourneyFileStatePort } from './lms-assignment-file-state.port';

/**
 * US-64.2: the learner's own attempts, each with its file states shown as file states. A file
 * that is transferring, scanning or quarantined never makes an attempt read as submitted.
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
  const rows = await prisma.assignment_attempts.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
      student_id: input.studentId,
      ...(input.cursor ? { id: { gt: input.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
    select: { id: true, attempt_no: true, state: true, receipt_at: true },
  });
  const page = rows.slice(0, take);
  const fileRows = page.length
    ? await prisma.assignment_attempt_files.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          attempt_id: { in: page.map((r) => r.id) },
        },
        select: { attempt_id: true, file_id: true },
        take: page.length * 10,
      })
    : [];
  const states = fileRows.length
    ? await files.statesFor({
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        ownerPrincipalId: input.principalId,
        fileIds: fileRows.map((f) => f.file_id),
      })
    : new Map<string, string>();
  const data = [];
  for (const row of page) {
    const lateness = await latestLatenessClassification(prisma, scope, row.id);
    data.push({
      ...attemptBody(row, lateness),
      files: fileRows
        .filter((f) => f.attempt_id === row.id)
        .map((f) => ({ fileId: f.file_id, state: states.get(f.file_id) ?? 'UNKNOWN' })),
    });
  }
  return { data, nextCursor: rows.length > take ? page[page.length - 1].id : null };
}
