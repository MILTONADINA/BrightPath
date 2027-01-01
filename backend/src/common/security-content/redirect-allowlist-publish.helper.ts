import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  actOnRedirect,
  staleVersion,
  type Acting,
} from './redirect-allowlist-act.helper';
import {
  auditPlatformRecord,
  intentDigest,
  isUniqueViolation,
  refuseSelfApproval,
  versionRefusal,
  type PlatformOperatorPort,
} from './governed-record.helper';

const FAMILY = 'platform.redirect_allowlist';

export interface RedirectPublicationInput {
  intent_id: string;
  reason: string;
  /** The version in force that the approver reviewed the draft against. */
  base_version: number;
}

/**
 * Approve one draft: the publication fact puts its origins in force. Only the
 * newest draft of the version in force, by another person, and never one that
 * names an origin ended after it was written.
 */
export async function publishRedirectVersion(
  prisma: PrismaService,
  operators: PlatformOperatorPort,
  acting: Acting,
  draftId: string,
  body: RedirectPublicationInput,
) {
  const digest = intentDigest('redirect-allowlist.publish', {
    actor: acting.personId,
    draft: draftId,
    reason: body.reason,
    base_version: body.base_version,
  });
  const alreadyPublished = () =>
    versionRefusal(
      'ALREADY_PUBLISHED',
      'This draft has already been published',
    );
  const write = () =>
    actOnRedirect(prisma, operators, acting, {
      duty: 'approve',
      digest,
      find: (tx) =>
        tx.redirect_allowlist_version_publications.findFirst({
          where: { intent_id: body.intent_id },
        }),
      run: async (tx, approver, refusable) => {
        const draft = await refusable(async () => {
          const found = await tx.redirect_allowlist_version_drafts.findFirst({
            where: { id: draftId },
          });
          if (!found) {
            throw new DomainException(
              ErrorCode.SECURITY_RECORD_NOT_FOUND,
              'Security record not found',
            );
          }
          refuseSelfApproval(found.drafted_by, approver, FAMILY);
          const publications = tx.redirect_allowlist_version_publications;
          if (await publications.findFirst({ where: { draft_id: draftId } })) {
            throw alreadyPublished();
          }
          const latest = await publications.findFirst({
            where: { surface: found.surface },
            orderBy: { version: 'desc' },
          });
          const newest = await tx.redirect_allowlist_version_drafts.findFirst({
            where: { surface: found.surface, base_version: found.base_version },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          });
          const ended = await tx.redirect_allowlist_origin_endings.findFirst({
            where: {
              surface: found.surface,
              origin: { in: found.origins },
              ended_at: { gte: found.created_at },
            },
          });
          if (
            (latest?.version ?? 0) !== found.base_version ||
            body.base_version !== found.base_version ||
            newest?.id !== found.id ||
            ended
          ) {
            throw staleVersion();
          }
          return found;
        });
        const publication =
          await tx.redirect_allowlist_version_publications.create({
            data: {
              draft_id: draft.id,
              drafted_by: draft.drafted_by,
              approved_by: approver,
              surface: draft.surface,
              version: draft.base_version + 1,
              reason: body.reason,
              intent_id: body.intent_id,
              request_digest: digest,
              published_at: new Date(),
            },
          });
        await auditPlatformRecord(
          tx,
          approver,
          'redirect_allowlist.published',
          'RedirectAllowlistVersionPublication',
          publication.id,
        );
        return publication;
      },
    });
  try {
    return await write();
  } catch (error) {
    // A writer that got past the lock anyway lost a unique key.
    if (!isUniqueViolation(error)) throw error;
    const published =
      await prisma.redirect_allowlist_version_publications.findFirst({
        where: { draft_id: draftId },
      });
    throw published ? alreadyPublished() : staleVersion();
  }
}
