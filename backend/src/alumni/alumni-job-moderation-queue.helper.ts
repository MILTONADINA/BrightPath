import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  requireCapability,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import {
  ALUMNI_JOB_QUEUE_STATES,
  type AlumniJobModerationQueueQueryDto,
  type AlumniJobModerationQueuePageDto,
  type AlumniJobQueueItemDto,
  type AlumniJobReportsPageDto,
  type AlumniJobReportsQueryDto,
} from './dto/alumni-job-moderation-queue.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * FR-001 / US-47.1 staff moderation reads (spec "Screen Requirements: Jobs
 * moderation queue"). Order of checks: flag (off = absent), then
 * `alumni.job.moderate` on the requested leaf school, then the domain read.
 * Every Prisma query predicates tenant_id AND organization_id because the
 * backend connects as service_role and bypasses RLS. Pages are keyset-based
 * (default 25, max 100). No projection carries a CV, application field,
 * application status, the poster's id or the reporter's id.
 */

export const ALUMNI_JOB_QUEUE_DEFAULT_LIMIT = 25;
export const ALUMNI_JOB_QUEUE_MAX_LIMIT = 100;

export function queuePageLimit(limit: number | undefined): number {
  const requested = limit ?? ALUMNI_JOB_QUEUE_DEFAULT_LIMIT;
  return Math.max(1, Math.min(requested, ALUMNI_JOB_QUEUE_MAX_LIMIT));
}

async function admitModerator(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  organizationId: string,
): Promise<void> {
  await requireFlag(deps, actor.tenantId, 'alumni.jobs.enabled');
  await requireCapability(deps, actor, organizationId, 'alumni.job.moderate');
}

/** Per-posting pseudonym: lets a moderator spot repeat reports without identity. */
export function reporterRef(postingId: string, reporterUserId: string): string {
  return createHash('sha256')
    .update(`${postingId}:${reporterUserId}`, 'utf8')
    .digest('hex')
    .slice(0, 12);
}

const QUEUE_SELECT = {
  id: true,
  organization_id: true,
  poster_user_id: true,
  poster_verified: true,
  title: true,
  company: true,
  description: true,
  destination_validation_id: true,
  destination_result: true,
  audience_graduation_years: true,
  audience_programme_ids: true,
  expires_at: true,
  moderation_state: true,
  version: true,
} satisfies Prisma.alumni_job_postingsSelect;

export async function listModerationQueue(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  query: AlumniJobModerationQueueQueryDto,
): Promise<AlumniJobModerationQueuePageDto> {
  const org = query.organization_id;
  await admitModerator(deps, actor, org);
  const limit = queuePageLimit(query.limit);
  const state = query.state ?? 'PENDING';
  if (!ALUMNI_JOB_QUEUE_STATES.includes(state)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'Unsupported queue state',
    );
  }
  const scope = { tenant_id: actor.tenantId, organization_id: org };
  const rows = await deps.prisma.alumni_job_postings.findMany({
    where: { ...scope, moderation_state: state },
    select: QUEUE_SELECT,
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: limit + 1,
    ...callerCursorArgs(query.cursor, ['moderation_state']),
  });
  const page = rows.slice(0, limit);
  const ids = page.map((r) => r.id);
  if (ids.length === 0) return { items: [], next_cursor: null };

  const [validations, decisions, reportCounts] = await Promise.all([
    deps.prisma.alumni_job_destination_validations.findMany({
      where: {
        ...scope,
        id: { in: page.map((r) => r.destination_validation_id) },
      },
      select: {
        id: true,
        host: true,
        scheme: true,
        reason: true,
        validated_at: true,
      },
      take: ids.length,
    }),
    deps.prisma.alumni_job_moderation_decisions.findMany({
      where: { ...scope, posting_id: { in: ids } },
      select: {
        posting_id: true,
        decision: true,
        reason: true,
        posting_version: true,
        created_at: true,
      },
      orderBy: [{ posting_id: 'asc' }, { created_at: 'desc' }],
      distinct: ['posting_id'],
      take: ids.length,
    }),
    deps.prisma.alumni_job_reports.groupBy({
      by: ['posting_id'],
      where: { ...scope, posting_id: { in: ids } },
      _count: { _all: true },
    }),
  ]);
  const validationById = new Map(validations.map((v) => [v.id, v]));
  const decisionByPosting = new Map(decisions.map((d) => [d.posting_id, d]));
  const reportsByPosting = new Map(
    reportCounts.map((c) => [c.posting_id, c._count._all]),
  );

  const items: AlumniJobQueueItemDto[] = page.map((row) => {
    const v = validationById.get(row.destination_validation_id);
    const d = decisionByPosting.get(row.id);
    return {
      id: row.id,
      organization_id: row.organization_id,
      title: row.title,
      company: row.company,
      description: row.description,
      poster_verified: row.poster_verified,
      is_own_posting: row.poster_user_id === actor.userId,
      destination: {
        result: row.destination_result,
        host: v?.host ?? null,
        scheme: v?.scheme ?? null,
        reason: v?.reason ?? null,
        validated_at: v ? v.validated_at.toISOString() : null,
      },
      audience: {
        graduation_years: [...row.audience_graduation_years],
        programme_count: row.audience_programme_ids.length,
      },
      expires_at: row.expires_at.toISOString(),
      moderation_state: row.moderation_state,
      version: row.version,
      latest_decision: d
        ? {
            decision: d.decision,
            reason: d.reason,
            posting_version: d.posting_version,
            decided_at: d.created_at.toISOString(),
          }
        : null,
      report_count: reportsByPosting.get(row.id) ?? 0,
    };
  });
  return {
    items,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}

export async function listPostingReports(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  query: AlumniJobReportsQueryDto,
): Promise<AlumniJobReportsPageDto> {
  const org = query.organization_id;
  await admitModerator(deps, actor, org);
  const scope = { tenant_id: actor.tenantId, organization_id: org };
  const posting = await deps.prisma.alumni_job_postings.findFirst({
    where: { ...scope, id: postingId },
    select: { id: true },
  });
  // Another tenant's or leaf's posting is indistinguishable from a missing one.
  if (!posting)
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_NOT_FOUND,
      'Posting not found',
    );
  const limit = queuePageLimit(query.limit);
  const rows = await deps.prisma.alumni_job_reports.findMany({
    where: { ...scope, posting_id: posting.id },
    select: {
      id: true,
      posting_id: true,
      reporter_user_id: true,
      reason: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...callerCursorArgs(query.cursor),
  });
  const page = rows.slice(0, limit);
  return {
    items: page.map((r) => ({
      id: r.id,
      posting_id: r.posting_id,
      reporter_ref: reporterRef(r.posting_id, r.reporter_user_id),
      reason: r.reason,
      reported_at: r.created_at.toISOString(),
    })),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}
