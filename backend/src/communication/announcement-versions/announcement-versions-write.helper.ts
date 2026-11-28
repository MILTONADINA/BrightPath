import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../../common/rich-content-allowlist.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../../common/pending-schema.helper';
import {
  announcementContentDigest,
  type AnnouncementVersionRow,
  type DerivedAnnouncementAudience,
} from './announcement-version-content.helper';
import type { AnnouncementVersionKind } from './dto/announcement-versions.dto';

const SCHEMA_LABEL = 'Announcement versions';

export interface VersionWriteResult {
  row: AnnouncementVersionRow;
  replayed: boolean;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** One authoritative version per intent: same digest replays, other is a conflict. */
export async function replayAnnouncementIntent(
  prisma: PrismaService,
  tenantId: string,
  intentId: string,
  expected: {
    kind: AnnouncementVersionKind;
    digest: string;
    announcementId?: string;
  },
): Promise<VersionWriteResult | null> {
  const prior = await prisma.announcement_versions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  const same =
    prior.kind === expected.kind &&
    prior.content_digest === expected.digest &&
    (expected.announcementId === undefined ||
      prior.announcement_id === expected.announcementId);
  if (!same) {
    throw new DomainException(
      ErrorCode.ANNOUNCEMENT_INTENT_CONFLICT,
      'This intent was already used for a different announcement change.',
    );
  }
  return { row: prior, replayed: true };
}

export interface PublishInput {
  tenantId: string;
  authorId: string;
  audience: DerivedAnnouncementAudience;
  title: string;
  content: string;
  effectiveAt: Date;
  expiresAt: Date | null;
  intentId: string;
}

/** Publish: the announcement projection, version 1 and the audit row commit together. */
export async function publishVersionedAnnouncement(
  prisma: PrismaService,
  input: PublishInput,
): Promise<VersionWriteResult> {
  const content = sanitizeStoredRichContent(input.content);
  const digest = announcementContentDigest({
    kind: 'PUBLISH',
    title: input.title,
    content,
    audience_ref: input.audience.audienceRef,
    class_id: input.audience.classId,
    effective_at: input.effectiveAt,
    expires_at: input.expiresAt,
  });
  const replay = await replayAnnouncementIntent(
    prisma,
    input.tenantId,
    input.intentId,
    {
      kind: 'PUBLISH',
      digest,
    },
  );
  if (replay) return replay;
  try {
    const row = await requireAppliedSchema(
      SCHEMA_LABEL,
      PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
      () =>
        prisma.$transaction(async (tx) => {
          const announcement = await tx.announcements.create({
            data: {
              tenant_id: input.tenantId,
              organization_id: input.audience.organizationId,
              title: input.title,
              content,
              author_id: input.authorId,
              target_audience: input.audience.audienceRef,
              target_class_id: input.audience.classId,
              // Ordinary announcement: priority is never caller-controlled.
              priority: 'normal',
              publish_at: input.effectiveAt,
              expires_at: input.expiresAt,
              is_published: true,
            },
            select: { id: true },
          });
          const version = await tx.announcement_versions.create({
            data: {
              tenant_id: input.tenantId,
              organization_id: input.audience.organizationId,
              announcement_id: announcement.id,
              version_no: 1,
              kind: 'PUBLISH',
              title: input.title,
              content,
              content_digest: digest,
              audience_ref: input.audience.audienceRef,
              target_class_id: input.audience.classId,
              effective_at: input.effectiveAt,
              expires_at: input.expiresAt,
              author_id: input.authorId,
              intent_id: input.intentId,
            },
          });
          await writeAnnouncementAudit(tx, version, input.authorId);
          return version;
        }),
    );
    return { row, replayed: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await replayAnnouncementIntent(
      prisma,
      input.tenantId,
      input.intentId,
      {
        kind: 'PUBLISH',
        digest,
      },
    );
    if (raced) return raced;
    throw error;
  }
}

export interface LifecycleInput {
  tenantId: string;
  /** School ids the caller's authorizing rows cover; null = tenant-wide. */
  organizationIds: string[] | null;
  announcementId: string;
  actorId: string;
  kind: Exclude<AnnouncementVersionKind, 'PUBLISH'>;
  baseVersion: number;
  intentId: string;
  title?: string;
  content?: string;
}

function lifecycleConflict(message: string): DomainException {
  return new DomainException(ErrorCode.ANNOUNCEMENT_STATE_CONFLICT, message);
}

/** Correction, withdrawal or republish appends version n+1 on an exact base. */
export async function appendAnnouncementVersion(
  prisma: PrismaService,
  input: LifecycleInput,
): Promise<VersionWriteResult> {
  const latest = await prisma.announcement_versions.findFirst({
    where: {
      tenant_id: input.tenantId,
      announcement_id: input.announcementId,
      ...(input.organizationIds
        ? { organization_id: { in: input.organizationIds } }
        : {}),
    },
    orderBy: { version_no: 'desc' },
  });
  if (!latest) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Announcement not found',
    );
  }
  const next = {
    title:
      input.kind === 'CORRECTION'
        ? (input.title ?? latest.title)
        : latest.title,
    content:
      input.kind === 'CORRECTION' && input.content !== undefined
        ? sanitizeStoredRichContent(input.content)
        : latest.content,
  };
  const digest = announcementContentDigest({
    kind: input.kind,
    ...next,
    audience_ref: latest.audience_ref,
    class_id: latest.target_class_id,
    effective_at: latest.effective_at,
    expires_at: latest.expires_at,
  });
  const replay = await replayAnnouncementIntent(
    prisma,
    input.tenantId,
    input.intentId,
    {
      kind: input.kind,
      digest,
      announcementId: input.announcementId,
    },
  );
  if (replay) return replay;
  if (latest.version_no !== input.baseVersion) {
    throw new DomainException(
      ErrorCode.ANNOUNCEMENT_VERSION_STALE_BASE,
      'The announcement changed since this version was read.',
      { current_version: latest.version_no },
    );
  }
  const withdrawn = latest.kind === 'WITHDRAWAL';
  if (input.kind === 'REPUBLISH' && !withdrawn) {
    throw lifecycleConflict(
      'Only a withdrawn announcement can be republished.',
    );
  }
  if (input.kind !== 'REPUBLISH' && withdrawn) {
    throw lifecycleConflict('The announcement is withdrawn.');
  }
  try {
    const row = await requireAppliedSchema(
      SCHEMA_LABEL,
      PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
      () =>
        prisma.$transaction(async (tx) => {
          const version = await tx.announcement_versions.create({
            data: {
              tenant_id: latest.tenant_id,
              organization_id: latest.organization_id,
              announcement_id: latest.announcement_id,
              version_no: latest.version_no + 1,
              kind: input.kind,
              ...next,
              content_digest: digest,
              audience_ref: latest.audience_ref,
              target_class_id: latest.target_class_id,
              effective_at: latest.effective_at,
              expires_at: latest.expires_at,
              author_id: input.actorId,
              intent_id: input.intentId,
            },
          });
          const projected = await tx.announcements.updateMany({
            where: {
              id: latest.announcement_id,
              tenant_id: latest.tenant_id,
              organization_id: latest.organization_id,
            },
            data: {
              ...(input.kind === 'CORRECTION' ? next : {}),
              ...(input.kind === 'WITHDRAWAL' ? { is_published: false } : {}),
              ...(input.kind === 'REPUBLISH' ? { is_published: true } : {}),
              updated_at: new Date(),
            },
          });
          if (projected.count !== 1) {
            throw lifecycleConflict(
              'The announcement projection is unavailable.',
            );
          }
          await writeAnnouncementAudit(tx, version, input.actorId);
          return version;
        }),
    );
    return { row, replayed: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await replayAnnouncementIntent(
      prisma,
      input.tenantId,
      input.intentId,
      {
        kind: input.kind,
        digest,
        announcementId: input.announcementId,
      },
    );
    if (raced) return raced;
    throw new DomainException(
      ErrorCode.ANNOUNCEMENT_VERSION_STALE_BASE,
      'The announcement changed concurrently.',
    );
  }
}

/** In-transaction audit fact for every committed version (no content body). */
async function writeAnnouncementAudit(
  tx: Prisma.TransactionClient,
  version: AnnouncementVersionRow & {
    tenant_id: string;
    organization_id: string;
    id: string;
  },
  actorId: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: version.tenant_id,
      school_id: version.organization_id,
      user_id: actorId,
      action: `announcement.${version.kind.toLowerCase()}`,
      resource_type: 'announcement',
      resource_id: version.announcement_id,
      status: 'success',
      changes: { version: version.version_no, version_id: version.id },
    },
  });
}
