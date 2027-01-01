import type { Prisma } from '@prisma/client';
import { deny, type Standing } from '../../queues/governed-standing.guard';
import type { Content, Version } from '../../queues/governed-store.helper';
import { FILE_STATE } from './files-use-states';
import { lockFileObjectState } from './files-use-scope.helper';

type School = NonNullable<Standing['school']>;

/** Serialize with cleanup; a prior claim or an uncertain outcome is not evidence of bytes. */
export async function lockHoldTarget(
  tx: Prisma.TransactionClient,
  school: School,
  content: Content,
) {
  const file = await lockFileObjectState(tx, {
    ...school,
    id: content.subject,
  });
  if (file?.state !== FILE_STATE.USABLE || file.legal_hold) deny();
  const where = { ...school, object_id: content.subject };
  const claim = await tx.file_cleanup_attempts.findFirst({
    where: { ...where, outcome: 'CLAIMED' },
    select: { id: true },
  });
  const last = await tx.file_cleanup_attempts.findFirst({
    where,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { outcome: true },
  });
  if (claim || last?.outcome === 'INDETERMINATE') deny();
  const current = await tx.evidence_holds.findFirst({
    where: {
      ...school,
      target_type: 'file_object',
      target_id: content.subject,
      OR: [
        { legal_hold: true },
        { expires_at: null },
        { expires_at: { gt: new Date() } },
      ],
    },
    select: { id: true },
  });
  if (current || !content.expires || content.expires <= new Date()) deny();
}

export async function applyEvidenceHold(
  tx: Prisma.TransactionClient,
  school: School,
  row: Version,
) {
  await tx.evidence_holds.create({
    data: {
      ...school,
      id: row.id,
      target_type: 'file_object',
      target_id: row.subject,
      purpose: row.reason,
      legal_hold: false,
      expires_at: row.expires,
    },
  });
}
