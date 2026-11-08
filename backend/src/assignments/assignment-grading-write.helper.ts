import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { atTimestampVersion } from '../common/timestamp-version';

type SubmissionSnapshot = {
  id: string;
  tenant_id: string;
  status: string;
  updated_at: Date;
  submission_text?: string | null;
  submission_notes?: string | null;
};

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
      updated_at: atTimestampVersion(snapshot.updated_at),
      submission_text: snapshot.submission_text ?? null,
      submission_notes: snapshot.submission_notes ?? null,
    },
    data: { ...data, updated_at: new Date() },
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
