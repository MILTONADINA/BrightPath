import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 FR-016 (BP-BLUEPRINT-0296-R02-AC-001) with FR-009. The read
 * projection of a version an upheld appeal restored. The acceptance criterion pins
 * "the appropriate version" as "the most recent message version that the upheld
 * appeal outcome names, projected through the current audience and purpose rules";
 * the restoration step records that version as a `message_version` remedy with result
 * `restored` (comm-moderation-remedy-check.helper.ts), and this helper is the read
 * path that projects it:
 *
 * - A message with a restored version is read with that version's sanitized content in
 *   place of its live content. Nothing is written: the live row, every version and all
 *   held evidence stay as they are.
 * - The newest restored remedy of the message wins (latest `checked_at`).
 * - A version appended after the restoration means the sender made an authorized edit
 *   or retraction afterwards (BP-BLUEPRINT-0479-R02-AC-001: "an authorized edit or
 *   retraction appends a view change"), so the live row is read again.
 * - The audience is not decided here: callers apply it per viewer before projecting
 *   (membership, blocks, relationships, suppressions) and a restriction in force still
 *   withholds the message.
 *
 * Every query carries the tenant predicate plus the resource predicate (the report's
 * message, the version's message); conversation tables carry no school column. When a
 * bounded lookup overflows, `complete` is false and the caller withholds every message
 * of the page (fail closed) rather than show unnamed content.
 */
export const RESTORED_VERSION_LOOKUP_CAP = 1000;

/** The remedy kind and result a restoration records for a restored version. */
const VERSION_REMEDY = 'message_version';
const RESTORED = 'restored';

export type RestoredVersionClient = Pick<
  PrismaService,
  | 'comm_message_reports'
  | 'comm_moderation_remedies'
  | 'conversation_message_versions'
>;

export interface RestoredVersions {
  /** message id -> sanitized content of the version the appeal restored. */
  contents: ReadonlyMap<string, string>;
  complete: boolean;
}

const EMPTY: RestoredVersions = { contents: new Map(), complete: true };
const UNDECIDED: RestoredVersions = { contents: new Map(), complete: false };

interface RestoredRemedy {
  messageId: string;
  versionId: string;
  checkedAt: Date;
}

/** The newest restored version remedy per message among the given cases. */
async function newestRemedies(
  prisma: RestoredVersionClient,
  tenantId: string,
  reports: ReadonlyArray<{ id: string; message_id: string }>,
): Promise<Map<string, RestoredRemedy> | null> {
  const messageOf = new Map(reports.map((r) => [r.id, r.message_id]));
  const remedies = await prisma.comm_moderation_remedies.findMany({
    where: {
      tenant_id: tenantId,
      report_id: { in: [...messageOf.keys()] },
      remedy_kind: VERSION_REMEDY,
      result: RESTORED,
    },
    select: { report_id: true, target_ref: true, checked_at: true },
    orderBy: [{ checked_at: 'desc' }, { id: 'desc' }],
    take: RESTORED_VERSION_LOOKUP_CAP + 1,
  });
  if (remedies.length > RESTORED_VERSION_LOOKUP_CAP) return null;
  const newest = new Map<string, RestoredRemedy>();
  for (const remedy of remedies) {
    const messageId = messageOf.get(remedy.report_id);
    if (messageId === undefined) continue;
    const prior = newest.get(messageId);
    if (prior && prior.checkedAt >= remedy.checked_at) continue;
    newest.set(messageId, {
      messageId,
      versionId: remedy.target_ref,
      checkedAt: remedy.checked_at,
    });
  }
  return newest;
}

/**
 * The restored-version content of each message in `messageIds` that has one. One
 * report lookup when no message was reported (the common case).
 */
export async function restoredVersionContents(
  prisma: RestoredVersionClient,
  tenantId: string,
  messageIds: readonly string[],
): Promise<RestoredVersions> {
  const ids = [...new Set(messageIds)];
  if (ids.length === 0) return EMPTY;
  if (ids.length > RESTORED_VERSION_LOOKUP_CAP) return UNDECIDED;
  const reports = await prisma.comm_message_reports.findMany({
    where: { tenant_id: tenantId, message_id: { in: ids } },
    select: { id: true, message_id: true },
    take: RESTORED_VERSION_LOOKUP_CAP + 1,
  });
  if (reports.length === 0) return EMPTY;
  if (reports.length > RESTORED_VERSION_LOOKUP_CAP) return UNDECIDED;
  const newest = await newestRemedies(prisma, tenantId, reports);
  if (newest === null) return UNDECIDED;
  if (newest.size === 0) return EMPTY;
  const restored = [...newest.values()];
  const versions = await prisma.conversation_message_versions.findMany({
    where: {
      tenant_id: tenantId,
      message_id: { in: restored.map((r) => r.messageId) },
      OR: [
        { id: { in: restored.map((r) => r.versionId) } },
        {
          created_at: {
            gt: new Date(Math.min(...restored.map((r) => +r.checkedAt))),
          },
        },
      ],
    },
    select: {
      id: true,
      message_id: true,
      content_sanitized: true,
      created_at: true,
    },
    take: RESTORED_VERSION_LOOKUP_CAP + 1,
  });
  if (versions.length > RESTORED_VERSION_LOOKUP_CAP) return UNDECIDED;
  const contents = new Map<string, string>();
  for (const remedy of restored) {
    const own = versions.filter((v) => v.message_id === remedy.messageId);
    const version = own.find((v) => v.id === remedy.versionId);
    const editedSince = own.some((v) => v.created_at > remedy.checkedAt);
    if (version && !editedSince) {
      contents.set(remedy.messageId, version.content_sanitized);
    }
  }
  return { contents, complete: true };
}
