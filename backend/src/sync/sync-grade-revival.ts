import { SyncGradeClientIntent } from './dto/sync-push-grade.dto';

interface GradeRevivalCandidate {
  deletedAt: Date | null;
  intent?: SyncGradeClientIntent;
  clientCreatedAt?: string;
  baseUpdatedAt?: string;
}

/** Decide whether an existing grade must remain unchanged as a replay. */
export function isStrictGradeReplay({
  deletedAt,
  intent,
  clientCreatedAt,
  baseUpdatedAt,
}: GradeRevivalCandidate): boolean {
  // Safe legacy default: a queued create without its creation time must NOT
  // revive a tombstone. A lost revival is recoverable by re-entering the grade;
  // a resurrected deletion silently corrupts the student's transcript. New
  // Flutter create operations always persist this timestamp when enqueued.
  const intentionalOverwrite = intent === SyncGradeClientIntent.Overwrite;
  const intentionalRevival =
    deletedAt != null &&
    intent === SyncGradeClientIntent.Create &&
    clientCreatedAt != null &&
    deletedAt.getTime() <= new Date(clientCreatedAt).getTime();
  const tombstoneReplay =
    deletedAt != null && !intentionalOverwrite && !intentionalRevival;
  const noBaseReplay =
    !baseUpdatedAt && !intentionalOverwrite && !intentionalRevival;

  return tombstoneReplay || noBaseReplay;
}
