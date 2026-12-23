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

const FAMILY = 'security.retention_policy';

export type RetentionRecordKind =
  'incident_evidence' | 'visitor_entry' | 'round_observation';

function stale() {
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

/** The latest version of the school for a kind (and class); 0 when none. */
export async function latestRetentionVersion(
  db: Pick<PrismaService, 'security_retention_policies'>,
  actor: SecurityActor,
  recordKind: string,
  retentionClass?: string,
): Promise<number> {
  const row = await db.security_retention_policies.findFirst({
    where: {
      ...schoolScope(actor),
      record_kind: recordKind,
      ...(retentionClass ? { retention_class: retentionClass } : {}),
    },
    orderBy: { version: 'desc' },
  });
  return row?.version ?? 0;
}

/**
 * Publish one draft: append the security_retention_policies row the readers
 * take and the publication fact, in one transaction. Versions are numbered per
 * school and record kind, so the reader's newest version is the newest
 * publication; a draft goes stale only when its own class moved.
 */
export function publishRetentionPolicy(
  prisma: PrismaService,
  actor: SecurityActor,
  draftId: string,
  body: { intent_id: string; reason: string },
  now: Date,
) {
  const scope = schoolScope(actor);
  const digest = intentDigest('retention-policy.publish', {
    ...scope,
    actor: actor.userId,
    draft: draftId,
    reason: body.reason,
  });
  return applyOnce({
    digest,
    find: () =>
      prisma.security_retention_policy_publications.findFirst({
        where: { ...scope, intent_id: body.intent_id },
      }),
    collided: async () => {
      const prior =
        await prisma.security_retention_policy_publications.findFirst({
          where: { ...scope, draft_id: draftId },
        });
      if (prior) throw alreadyPublished();
      // The intent key is per tenant: another school of it may hold this one.
      const taken =
        await prisma.security_retention_policy_publications.findFirst({
          where: { tenant_id: scope.tenant_id, intent_id: body.intent_id },
          select: { id: true },
        });
      if (taken) return securityIntentConflict();
      throw stale();
    },
    effect: () =>
      prisma.$transaction(async (tx) => {
        const draft = await tx.security_retention_policy_drafts.findFirst({
          where: { ...scope, id: draftId },
        });
        if (!draft) throw securityRecordNotFound();
        refuseSelfApproval(draft.drafted_by, actor.userId, FAMILY);
        const prior = await tx.security_retention_policy_publications.findFirst(
          { where: { ...scope, draft_id: draftId } },
        );
        if (prior) throw alreadyPublished();
        const { record_kind: kind, retention_class: retentionClass } = draft;
        const ofClass = await latestRetentionVersion(
          tx,
          actor,
          kind,
          retentionClass,
        );
        if (ofClass !== draft.base_version) throw stale();
        const version = (await latestRetentionVersion(tx, actor, kind)) + 1;
        await tx.security_retention_policies.create({
          data: {
            ...scope,
            record_kind: kind,
            retention_class: retentionClass,
            period_days: draft.period_days,
            version,
            created_by: draft.drafted_by,
            created_at: now,
          },
        });
        const publication =
          await tx.security_retention_policy_publications.create({
            data: {
              ...scope,
              draft_id: draft.id,
              drafted_by: draft.drafted_by,
              published_by: actor.userId,
              record_kind: kind,
              retention_class: retentionClass,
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
          'security.retention_policy.published',
          'SecurityRetentionPolicyPublication',
          publication.id,
        );
        return publication;
      }),
  });
}
