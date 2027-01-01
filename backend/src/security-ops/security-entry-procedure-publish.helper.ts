import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  applyOnce,
  intentDigest,
  refuseSelfApproval,
  versionRefusal,
} from '../common/security-content/governed-record.helper';
import {
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import { auditGovernedRecord, schoolScope } from './security-governance.helper';

const FAMILY = 'security.entry_procedures';

export function entryProcedureStale() {
  return versionRefusal(
    'STALE',
    'A newer version was published after this draft was written; draft again',
  );
}

function alreadyPublished() {
  return versionRefusal(
    'ALREADY_PUBLISHED',
    'This draft has already been published',
  );
}

/** The latest version number of the school's procedure; 0 when none. */
export async function latestEntryProcedureVersion(
  db: Pick<PrismaService, 'security_entry_procedures'>,
  actor: SecurityActor,
): Promise<number> {
  const row = await db.security_entry_procedures.findFirst({
    where: schoolScope(actor),
    orderBy: { version: 'desc' },
  });
  return row?.version ?? 0;
}

/**
 * Publish one draft: append the security_entry_procedures row the readers take
 * and the publication fact, in one transaction. The caller has already been
 * checked against the school's named approvers; `authorize` checks again on
 * this transaction, before anything is read or written.
 */
export function publishEntryProcedure(
  prisma: PrismaService,
  actor: SecurityActor,
  draftId: string,
  body: { intent_id: string; reason: string },
  now: Date,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const scope = schoolScope(actor);
  const digest = intentDigest('entry-procedure.publish', {
    ...scope,
    actor: actor.userId,
    draft: draftId,
    reason: body.reason,
  });
  const publicationOfDraft = () =>
    prisma.security_entry_procedure_publications.findFirst({
      where: { ...scope, draft_id: draftId },
    });
  return applyOnce({
    digest,
    find: () =>
      prisma.security_entry_procedure_publications.findFirst({
        where: { ...scope, intent_id: body.intent_id },
      }),
    collided: async () => {
      throw (await publicationOfDraft())
        ? alreadyPublished()
        : entryProcedureStale();
    },
    effect: () =>
      withNaturalKeyLock(
        prisma,
        FAMILY,
        [scope.tenant_id, scope.organization_id],
        async (tx) => {
          await authorize(tx);
          const draft = await tx.security_entry_procedure_drafts.findFirst({
            where: { ...scope, id: draftId },
          });
          if (!draft) throw securityRecordNotFound();
          refuseSelfApproval(draft.drafted_by, actor.userId, FAMILY);
          const prior =
            await tx.security_entry_procedure_publications.findFirst({
              where: { ...scope, draft_id: draftId },
            });
          if (prior) throw alreadyPublished();
          const latest = await latestEntryProcedureVersion(tx, actor);
          if (latest !== draft.base_version) throw entryProcedureStale();
          // Only the newest draft of this version is publishable.
          const newest = await tx.security_entry_procedure_drafts.findFirst({
            where: { ...scope, base_version: draft.base_version },
            orderBy: { created_at: 'desc' },
          });
          if (newest && newest.created_at > draft.created_at)
            throw entryProcedureStale();
          const version = latest + 1;
          await tx.security_entry_procedures.create({
            data: {
              ...scope,
              version,
              required_fields: draft.required_fields,
              retention_class: draft.retention_class,
              day_boundary_minutes: draft.day_boundary_minutes,
              created_by: draft.drafted_by,
              created_at: now,
            },
          });
          const publication =
            await tx.security_entry_procedure_publications.create({
              data: {
                ...scope,
                draft_id: draft.id,
                drafted_by: draft.drafted_by,
                published_by: actor.userId,
                version,
                reason: body.reason,
                intent_id: body.intent_id,
                request_digest: digest,
                published_at: now,
              },
            });
          await auditGovernedRecord(
            tx,
            actor,
            'security.entry_procedure.published',
            'SecurityEntryProcedurePublication',
            publication.id,
          );
          return publication;
        },
      ),
  });
}
