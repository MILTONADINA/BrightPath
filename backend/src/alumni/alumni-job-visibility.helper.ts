import { Prisma, type alumni_job_postings } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  ALUMNI_JOB_DISCLAIMER,
  postingVisibility,
  type ViewerAudience,
} from '../common/graph-alumni-jobs-community-policy-helper';
import type { AlumniJobsListQueryDto } from './dto/alumni-jobs-community.dto';
import {
  emitAlumniSignal,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';

/**
 * FR-001 / US-47.1 discovery. The viewer audience is derived on the server
 * (BPB-ALUMNI-PROFILE-CONSENT port); a viewer-supplied year only narrows the
 * result and never widens it. Every query predicates tenant AND leaf school,
 * APPROVED moderation, a verified poster, an unexpired window and a current
 * destination validation (Prisma is service_role and bypasses RLS).
 */

export const ALUMNI_JOBS_DEFAULT_LIMIT = 25;
export const ALUMNI_JOBS_MAX_LIMIT = 100;

export function visiblePostingWhere(
  tenantId: string,
  viewer: ViewerAudience,
  now: Date,
): Prisma.alumni_job_postingsWhereInput {
  const audience: Prisma.alumni_job_postingsWhereInput[] = [];
  if (viewer.graduation_year !== null) {
    audience.push({
      audience_graduation_years: { has: viewer.graduation_year },
    });
  }
  if (viewer.programme_ids.length > 0) {
    audience.push({
      audience_programme_ids: { hasSome: viewer.programme_ids },
    });
  }
  return {
    tenant_id: tenantId,
    organization_id: viewer.organization_id,
    poster_verified: true,
    moderation_state: 'APPROVED',
    destination_result: 'VALID',
    expires_at: { gt: now },
    // No audience fact means no match (never a wildcard).
    OR: audience.length > 0 ? audience : [{ id: { in: [] } }],
  };
}

type PostingRow = alumni_job_postings;

/** FR-002: the projection carries no qualification, safety or hiring field. */
export function projectPostingForViewer(row: PostingRow) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    description: row.description,
    expires_at: row.expires_at.toISOString(),
    disclaimer: ALUMNI_JOB_DISCLAIMER,
    abuse_report_route: `/alumni/jobs/${row.id}/reports`,
  };
}

function factsOf(row: PostingRow) {
  return {
    organization_id: row.organization_id,
    poster_verified: row.poster_verified,
    moderation_state: row.moderation_state,
    expires_at: row.expires_at,
    destination_result: row.destination_result,
    audience: {
      graduation_years: row.audience_graduation_years,
      programme_ids: row.audience_programme_ids,
    },
  };
}

export async function listVisibleJobs(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  query: AlumniJobsListQueryDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.jobs.enabled');
  const viewer = await deps.ports.viewerAudience(actor.tenantId, actor.userId);
  if (!viewer) return { items: [], next_cursor: null };
  const limit = Math.min(
    query.limit ?? ALUMNI_JOBS_DEFAULT_LIMIT,
    ALUMNI_JOBS_MAX_LIMIT,
  );
  const where: Prisma.alumni_job_postingsWhereInput = {
    AND: [
      visiblePostingWhere(actor.tenantId, viewer, now),
      query.graduation_year !== undefined
        ? { audience_graduation_years: { has: query.graduation_year } }
        : {},
      query.cursor ? { id: { gt: query.cursor } } : {},
    ],
  };
  const rows = await deps.prisma.alumni_job_postings.findMany({
    where,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  // Belt and braces: the pure verdict must agree with the query predicate.
  const items = page
    .filter((row) => postingVisibility(factsOf(row), viewer, now).visible)
    .map(projectPostingForViewer);
  return {
    items,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}

/** Direct link: anything not visible to this viewer is a 404 (no existence leak). */
export async function findVisiblePosting(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  now: Date,
): Promise<{ row: PostingRow; viewer: ViewerAudience }> {
  await requireFlag(deps, actor.tenantId, 'alumni.jobs.enabled');
  const viewer = await deps.ports.viewerAudience(actor.tenantId, actor.userId);
  const notFound = () =>
    new DomainException(ErrorCode.ALUMNI_JOB_NOT_FOUND, 'Posting not found');
  if (!viewer) throw notFound();
  const row = await deps.prisma.alumni_job_postings.findFirst({
    where: {
      id: postingId,
      tenant_id: actor.tenantId,
      organization_id: viewer.organization_id,
    },
  });
  if (!row) throw notFound();
  const verdict = postingVisibility(factsOf(row), viewer, now);
  if (!verdict.visible) {
    if (
      verdict.reason === 'wrong_audience' ||
      verdict.reason === 'wrong_scope'
    ) {
      emitAlumniSignal('unsolicited_contact_denied', actor.tenantId);
    }
    throw notFound();
  }
  return { row, viewer };
}
