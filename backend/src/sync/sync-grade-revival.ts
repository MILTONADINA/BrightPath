import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  SyncGradeClientIntent,
  SyncPushGradeDto,
} from './dto/sync-push-grade.dto';
import { validatedSecret } from '../config/validated-secrets';

interface GradeRevivalCandidate {
  deletedAt: Date | null;
  intent?: SyncGradeClientIntent;
  baseUpdatedAt?: string;
  revivalAuthorized: boolean;
}

export interface GradeTombstoneCapability {
  tenantId: string;
  userId: string;
  existingId: string;
  deletedAt: Date;
  updatedAt: Date;
  dto: SyncPushGradeDto;
}

function capabilitySecret(): string {
  // FR-020: read through the validated configuration, never process.env.
  const secret = readValidatedSecret('ENCRYPTION_KEY is required for grade revival');
  return secret;
}

function capabilityBody(candidate: GradeTombstoneCapability): string {
  const { dto } = candidate;
  return JSON.stringify([
    'brightpath-grade-revival-v1',
    candidate.tenantId,
    candidate.userId,
    candidate.existingId,
    candidate.deletedAt.toISOString(),
    candidate.updatedAt.toISOString(),
    dto.id,
    dto.student_id,
    dto.subject_id,
    dto.assessment_id,
    dto.class_section_id,
    dto.term_id,
    dto.marks_obtained,
    dto.max_marks,
    dto.letter_grade ?? null,
    dto.points ?? null,
    dto.remarks ?? null,
  ]);
}

/** Server-issued capability bound to one exact tombstone and write payload. */
export function createGradeRevivalToken(
  candidate: GradeTombstoneCapability,
): string {
  return createHmac('sha256', capabilitySecret())
    .update(capabilityBody(candidate))
    .digest('hex');
}

export function hasValidGradeRevivalToken(
  candidate: GradeTombstoneCapability,
  token?: string,
): boolean {
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return false;
  const expected = Buffer.from(createGradeRevivalToken(candidate), 'hex');
  const supplied = Buffer.from(token, 'hex');
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

/** Decide whether an existing grade must remain unchanged as a replay. */
export function isStrictGradeReplay({
  deletedAt,
  intent,
  baseUpdatedAt,
  revivalAuthorized,
}: GradeRevivalCandidate): boolean {
  // Overwrite is meaningful only for a LIVE conflict. A tombstone can be
  // revived solely by a server-signed capability, never by device intent/time.
  const intentionalOverwrite =
    deletedAt == null && intent === SyncGradeClientIntent.Overwrite;
  const intentionalRevival = deletedAt != null && revivalAuthorized;
  const tombstoneReplay = deletedAt != null && !intentionalRevival;
  const noBaseReplay =
    !baseUpdatedAt && !intentionalOverwrite && !intentionalRevival;

  return tombstoneReplay || noBaseReplay;
}

/** Validated ENCRYPTION_KEY; the error names the use, never the value. */
function readValidatedSecret(message: string): string {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new Error(message);
  }
}
