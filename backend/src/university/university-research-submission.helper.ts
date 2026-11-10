import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import type { SubmittedVersion } from './research-examination.helper';
import type { SubmitThesisDto } from './dto/university-research-submission.dto';

/** Row shape of research_thesis_submissions as read by the service. */
export interface ThesisSubmissionRow {
  id: string;
  project_id: string;
  version: number;
  content_digest: string;
  receipt_id: string;
  intent_id: string;
  intent_digest: string;
  created_at: Date;
}

export function submissionDigest(
  projectId: string,
  dto: SubmitThesisDto,
): string {
  return createHash('sha256')
    .update(JSON.stringify([projectId, dto.content_digest]))
    .digest('hex');
}

/** The receipt is version-bound: it names the version it was issued for. */
export function submissionView(row: ThesisSubmissionRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    version: row.version,
    receipt_id: row.receipt_id,
    created_at: row.created_at,
  };
}

export function toSubmittedVersion(row: ThesisSubmissionRow): SubmittedVersion {
  return {
    version: row.version,
    contentDigest: row.content_digest,
    intentId: row.intent_id,
    receiptId: row.receipt_id,
  };
}

/**
 * True only when the caller's student row (profile_id = JWT subject, tenant
 * predicated) is the enrolled student of this project. Client-supplied ids never
 * decide identity.
 */
export async function callerIsProjectStudent(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
): Promise<boolean> {
  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return student !== null && student.id === studentId;
}
