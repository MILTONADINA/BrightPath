import type { PrismaService } from '../prisma/prisma.service';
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
import { securityIntentConflict } from './security-governance-conflict.helper';
import { auditGovernedRecord, schoolScope } from './security-governance.helper';

const FAMILY = 'security.entry_procedure';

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
 * checked against the school's named approvers.
 */
export function publishEntryProcedure(
  prisma: PrismaService,
  actor: SecurityActor,
  draftId: string,
  body: { intent_id: string; reason: string },
  now: Date,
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
      if (await publicationOfDraft()) throw alreadyPublished();
      // The intent key is per tenant: another school of it may hold this one.
      const taken =
        await prisma.security_entry_procedure_publications.findFirst({
          where: { tenant_id: scope.tenant_id, intent_id: body.intent_id },
          select: { id: true },
        });
      if (taken) return securityIntentConflict();
      throw entryProcedureStale();
    },
    effect: () =>
      prisma.$transaction(async (tx) => {
        const draft = await tx.security_entry_procedure_drafts.findFirst({
          where: { ...scope, id: draftId },
        });
        if (!draft) throw securityRecordNotFound();
        refuseSelfApproval(draft.drafted_by, actor.userId, FAMILY);
        const prior = await tx.security_entry_procedure_publications.findFirst({
          where: { ...scope, draft_id: draftId },
        });
        if (prior) throw alreadyPublished();
        const latest = await latestEntryProcedureVersion(tx, actor);
        if (latest !== draft.base_version) throw entryProcedureStale();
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
      }),
  });
}
