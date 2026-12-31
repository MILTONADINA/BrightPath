import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  applyOnce,
  auditPlatformRecord,
  intentDigest,
  refuseSelfApproval,
  versionRefusal,
} from './governed-record.helper';

const FAMILY = 'platform.redirect_allowlist';

const stale = () =>
  versionRefusal(
    'STALE',
    'A newer version was published after this draft was written; draft again',
  );
const alreadyPublished = () =>
  versionRefusal('ALREADY_PUBLISHED', 'This draft has already been published');

/**
 * Approve one draft: the publication fact puts its origins in force. The
 * caller has already been checked against the platform operator port.
 */
export function publishRedirectVersion(
  prisma: PrismaService,
  approverId: string,
  draftId: string,
  body: { intent_id: string; reason: string },
  now: Date,
) {
  const digest = intentDigest('redirect-allowlist.publish', {
    actor: approverId,
    draft: draftId,
    reason: body.reason,
  });
  const publications = prisma.redirect_allowlist_version_publications;
  return applyOnce({
    digest,
    find: () =>
      publications.findFirst({ where: { intent_id: body.intent_id } }),
    collided: async () => {
      throw (await publications.findFirst({ where: { draft_id: draftId } }))
        ? alreadyPublished()
        : stale();
    },
    effect: () =>
      prisma.$transaction(async (tx) => {
        const draft = await tx.redirect_allowlist_version_drafts.findFirst({
          where: { id: draftId },
        });
        if (!draft) {
          throw new DomainException(
            ErrorCode.SECURITY_RECORD_NOT_FOUND,
            'Security record not found',
          );
        }
        refuseSelfApproval(draft.drafted_by, approverId, FAMILY);
        const prior =
          await tx.redirect_allowlist_version_publications.findFirst({
            where: { draft_id: draftId },
          });
        if (prior) throw alreadyPublished();
        const latest =
          await tx.redirect_allowlist_version_publications.findFirst({
            where: { surface: draft.surface },
            orderBy: { version: 'desc' },
          });
        if ((latest?.version ?? 0) !== draft.base_version) throw stale();
        const publication =
          await tx.redirect_allowlist_version_publications.create({
            data: {
              draft_id: draft.id,
              drafted_by: draft.drafted_by,
              approved_by: approverId,
              surface: draft.surface,
              version: draft.base_version + 1,
              reason: body.reason,
              intent_id: body.intent_id,
              request_digest: digest,
              published_at: now,
            },
          });
        await auditPlatformRecord(
          tx,
          approverId,
          'redirect_allowlist.published',
          'RedirectAllowlistVersionPublication',
          publication.id,
        );
        return publication;
      }),
  });
}
