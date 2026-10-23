import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type SubmissionSnapshot = {
  id: string;
  tenant_id: string;
  status: string;
  updated_at: Date;
  submission_text?: string | null;
  submission_notes?: string | null;
  graded_at?: Date | null;
  score?: Prisma.Decimal | null;
  feedback?: string | null;
  graded_by?: string | null;
  letter_grade?: string | null;
};

function sameValue(stored: unknown, next: unknown): boolean {
  if (next instanceof Prisma.Decimal) {
    return stored != null && next.equals(stored as Prisma.Decimal.Value);
  }
  return (stored ?? null) === (next ?? null);
}

/**
 * A retried grade/return that changes nothing keeps the original graded_at: the
 * timestamp records when the outcome was reached, not when the request was last
 * replayed. Any changed field (score, feedback, status, grader, letter grade)
 * stamps a new time.
 */
function keepGradedAtWhenUnchanged(
  snapshot: SubmissionSnapshot,
  data: Prisma.assignment_submissionsUncheckedUpdateManyInput,
): Prisma.assignment_submissionsUncheckedUpdateManyInput {
  if (!snapshot.graded_at || !data.graded_at) return data;
  const fields = { ...data };
  delete fields.graded_at;
  const stored: Record<string, unknown> = { ...snapshot };
  const unchanged = Object.entries(fields).every(([key, value]) =>
    sameValue(stored[key], value),
  );
  return unchanged ? fields : data;
}

/** CAS a teacher state transition against the exact content/status they loaded. */
export async function updateGradingState(
  prisma: PrismaService,
  snapshot: SubmissionSnapshot,
  data: Prisma.assignment_submissionsUncheckedUpdateManyInput,
) {
  const changed = await prisma.assignment_submissions.updateMany({
    where: {
      id: snapshot.id,
      tenant_id: snapshot.tenant_id,
      status: snapshot.status,
      updated_at: snapshot.updated_at,
      submission_text: snapshot.submission_text ?? null,
      submission_notes: snapshot.submission_notes ?? null,
    },
    data: {
      ...keepGradedAtWhenUnchanged(snapshot, data),
      updated_at: new Date(),
    },
  });
  if (changed.count !== 1) {
    throw new ConflictException(
      'This submission changed while it was being graded; reload and try again',
    );
  }
  const saved = await prisma.assignment_submissions.findFirst({
    where: { id: snapshot.id, tenant_id: snapshot.tenant_id },
  });
  if (!saved) throw new ConflictException('Submission no longer exists');
  return saved;
}
