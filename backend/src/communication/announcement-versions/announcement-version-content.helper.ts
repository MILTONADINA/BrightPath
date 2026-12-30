import { createHash } from 'crypto';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import { resolveAnnouncementCreateOrganization } from '../announcement-organization-scope.helper';
import type {
  DurableProcessAnnouncementVersionDto,
  DurableProcessAudienceMaterializationDto,
  DurableProcessAudienceRef,
} from './dto/announcement-versions.dto';

/** Stable digest of the semantic content of one version (intent replay check). */
export function announcementContentDigest(parts: {
  kind: string;
  title: string;
  content: string;
  audience_ref: string;
  class_id: string | null;
  effective_at: Date;
  expires_at: Date | null;
}): string {
  const canonical = JSON.stringify([
    parts.kind,
    parts.title,
    parts.content,
    parts.audience_ref,
    parts.class_id,
    parts.effective_at.toISOString(),
    parts.expires_at ? parts.expires_at.toISOString() : null,
  ]);
  return `sha256:${createHash('sha256').update(canonical).digest('hex')}`;
}

export interface DerivedAnnouncementAudience {
  organizationId: string;
  audienceRef: DurableProcessAudienceRef;
  classId: string | null;
}

/**
 * The audience is server-derived: the school comes from the author's own
 * authorizing role rows and profile, and a class must belong to that exact
 * tenant AND school. Nothing the caller lists can widen it.
 */
export async function deriveAnnouncementAudience(
  prisma: PrismaService,
  tenantId: string,
  authorId: string,
  roleRows: readonly ActorRoleRow[],
  audienceRef: DurableProcessAudienceRef,
  classId: string | undefined,
): Promise<DerivedAnnouncementAudience> {
  const organizationId = await resolveAnnouncementCreateOrganization(
    prisma,
    tenantId,
    authorId,
    roleRows,
  );
  if (audienceRef !== 'class') {
    if (classId) {
      throw new DomainException(
        ErrorCode.ANNOUNCEMENT_AUDIENCE_INVALID,
        'A class may be named only for a class audience.',
      );
    }
    return { organizationId, audienceRef, classId: null };
  }
  if (!classId) {
    throw new DomainException(
      ErrorCode.ANNOUNCEMENT_AUDIENCE_INVALID,
      'A class audience requires a class.',
    );
  }
  const owned = await prisma.classes.findFirst({
    where: {
      id: classId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!owned) {
    throw new DomainException(
      ErrorCode.ANNOUNCEMENT_AUDIENCE_INVALID,
      'The class is outside the derived school.',
    );
  }
  return { organizationId, audienceRef, classId };
}

/**
 * Distinguish estimate, exclusions and committed recipients. A partially
 * materialized audience is PARTIAL, never reported as complete, and a caller
 * (for example CSV) count is never an input.
 */
export function summarizeAudienceMaterialization(input: {
  estimated: number | null;
  committed: number;
  excluded: number;
  materialization_complete: boolean;
}): DurableProcessAudienceMaterializationDto {
  const committed = Math.max(0, input.committed);
  const excluded = Math.max(0, input.excluded);
  let status = 'NOT_MATERIALIZED';
  if (input.materialization_complete) status = 'COMPLETE';
  else if (committed > 0 || excluded > 0) status = 'PARTIAL';
  return { estimated: input.estimated, committed, excluded, status };
}

export interface AnnouncementVersionRow {
  announcement_id: string;
  version_no: number;
  kind: string;
  title: string;
  content: string;
  audience_ref: string;
  target_class_id: string | null;
  effective_at: Date;
  expires_at: Date | null;
  author_id: string;
  audience_estimate: number | null;
  audience_committed: number;
  audience_excluded: number;
  materialization_complete: boolean;
  created_at: Date;
}

export function toAnnouncementVersionDto(
  row: AnnouncementVersionRow,
  replayed: boolean,
): DurableProcessAnnouncementVersionDto {
  return {
    announcement_id: row.announcement_id,
    version: row.version_no,
    kind: row.kind,
    title: row.title,
    content: row.content,
    audience_ref: row.audience_ref,
    class_id: row.target_class_id,
    effective_at: row.effective_at.toISOString(),
    expires_at: row.expires_at ? row.expires_at.toISOString() : null,
    author_id: row.author_id,
    audience: summarizeAudienceMaterialization({
      estimated: row.audience_estimate,
      committed: row.audience_committed,
      excluded: row.audience_excluded,
      materialization_complete: row.materialization_complete,
    }),
    replayed,
    created_at: row.created_at.toISOString(),
  };
}
