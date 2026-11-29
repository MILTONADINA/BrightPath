import { createHash } from 'node:crypto';
import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { sanitizeRichContent } from '../common/rich-content-allowlist.helper';
import { findSensitivePreviewCategories } from '../communication/communication-preview-minimisation.helper';
import { enqueueOutboxIn } from '../communication/outbox/comm-outbox-enqueue.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowGuardianRecipientPairs,
} from '../identity/learner-relationship-path-narrowing.helper';

/** A stable UUID derived from the mark's identity (register + learner). */
function markIdentity(recordId: string, learnerId: string): string {
  const bytes = createHash('sha256')
    .update(`attendance-absence:${recordId}:${learnerId}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The learners (with their first names) who have a guardian a message can
 * reach: a linked guardian account that, with identity.relationships ON, also
 * holds a live guardian relationship in the class's school (FR-012/FR-017).
 */
export async function reachableLearners(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  studentIds: string[],
): Promise<Map<string, string>> {
  const allLinks = await tx.student_guardians.findMany({
    // INV-TRUTH-004: every guardian link is needed before de-duplication; the
    // set is bounded to the already-validated absent student ids.
    where: { tenant_id: tenantId, student_id: { in: studentIds } },
    select: {
      student_id: true,
      guardians: { select: { user_id: true } },
      students: { select: { first_name: true } },
    },
    // prisma-scan-allow-unbounded: bounded to the validated absent student ids.
  });
  const links = await narrowGuardianRecipientPairs(
    tx,
    tenantId,
    [organizationId],
    allLinks.flatMap((l) =>
      l.guardians?.user_id
        ? [{ ...l, userId: l.guardians.user_id, learnerId: l.student_id }]
        : [],
    ),
    GUARDIAN_PATH_PROJECTION,
  );
  return new Map(
    links.map((l) => [l.student_id, l.students?.first_name ?? '']),
  );
}

/**
 * attendance-8: the guardian absence alert as a durable fact. For each newly
 * absent learner one outbox batch is accepted on the CALLER'S transaction
 * (the mark's), keyed by the mark's identity so a replay adds nothing
 * (at-least-once, idempotent). The outbox applies its own gates: the learner's
 * current guardian_messaging relationship and the SMS budget at acceptance;
 * relationship, preference, quiet hours and budget again at dispatch. A gate
 * that refuses an alert (no relationship, no budget) leaves the mark intact.
 */
export async function enqueueAbsenceAlerts(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    recordId: string;
    date: Date;
    studentIds: string[];
  },
): Promise<void> {
  if (args.studentIds.length === 0) return;
  const learners = await reachableLearners(
    tx,
    args.tenantId,
    args.organizationId,
    args.studentIds,
  );
  const day = args.date.toISOString().slice(0, 10);
  for (const [learnerId, firstName] of learners) {
    const named = sanitizeRichContent(
      `${firstName} was marked absent on ${day}.`.trim(),
      'sms',
    );
    const body =
      firstName && findSensitivePreviewCategories(named).length === 0
        ? named
        : `Your child was marked absent on ${day}.`;
    try {
      await enqueueOutboxIn(tx, {
        tenantId: args.tenantId,
        actorId: args.actorId,
        dto: {
          intent_id: markIdentity(args.recordId, learnerId),
          organization_id: args.organizationId,
          purpose: 'guardian_messaging',
          body,
          learner_refs: [learnerId],
        },
        body,
        now: new Date(),
      });
    } catch (error) {
      // The outbox's own refusals (no live relationship, no budget) are the
      // gates working; anything else must roll the whole mark back.
      if (
        !(error instanceof UnprocessableEntityException) &&
        !(error instanceof ForbiddenException)
      ) {
        throw error;
      }
    }
  }
}
