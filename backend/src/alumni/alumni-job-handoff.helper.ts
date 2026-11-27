import { createHash, randomBytes } from 'node:crypto';
import { DomainException, ErrorCode } from '../common/errors';
import {
  ALUMNI_HANDOFF_NOTICE,
  findForbiddenKeys,
  FORBIDDEN_APPLICATION_KEYS,
  HANDOFF_TOKEN_TTL_SECONDS,
} from '../common/graph-alumni-jobs-community-policy-helper';
import type {
  AlumniJobsHandoffDto,
  AlumniJobsReportDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniIntentDigest,
  replayOrRefuse,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import { checkJobDestination } from './alumni-job-destination.helper';
import { findVisiblePosting } from './alumni-job-visibility.helper';

/**
 * FR-003 / FR-004 / US-47.2 external hand-off. The only application mechanism
 * is a reviewed notice plus a single-use, short-lived token issued after the
 * destination is re-validated. No CV, application payload or status exists:
 * such a request is refused (400) as not covered by a hosted lifecycle.
 */

export function assertNoApplicationPayload(body: unknown): void {
  if (findForbiddenKeys(body, FORBIDDEN_APPLICATION_KEYS).length > 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_APPLICATION_UNSUPPORTED,
      'BrightPath does not host applications',
    );
  }
}

/** Read-only: no side effect, no token (spec API table). */
export async function readHandoffNotice(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  now: Date,
) {
  const { row } = await findVisiblePosting(deps, actor, postingId, now);
  return {
    posting_id: row.id,
    company: row.company,
    destination_host: new URL(row.destination_url).hostname,
    notice: ALUMNI_HANDOFF_NOTICE,
    collects_cv: false,
    tracks_application: false,
  };
}

export async function issueHandoff(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  body: AlumniJobsHandoffDto,
  now: Date,
) {
  assertNoApplicationPayload(body);
  const { row } = await findVisiblePosting(deps, actor, postingId, now);
  const digest = alumniIntentDigest(
    'alumni.handoff.issue',
    actor,
    postingId,
    body,
  );
  const prior = replayOrRefuse(
    await deps.prisma.alumni_job_handoffs.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  // The raw token is never stored, so a replay answers without it; the client
  // asks again with a new intent if the first response was lost.
  if (prior) {
    return {
      handoff_id: prior.id,
      token: null,
      expires_at: prior.expires_at.toISOString(),
      notice_version: prior.notice_version,
      replayed: true,
    };
  }

  // Edge case: a destination that changed or redirects after approval is
  // blocked here and the posting is flagged for moderator review.
  const verdict = await checkJobDestination(
    deps.ports,
    actor.tenantId,
    row.organization_id,
    row.destination_url,
  );
  if (!verdict.ok) {
    await deps.prisma.$transaction(async (tx) => {
      await tx.alumni_job_postings.updateMany({
        where: {
          id: row.id,
          tenant_id: actor.tenantId,
          organization_id: row.organization_id,
        },
        data: {
          destination_result: 'DENIED',
          moderation_state: 'FLAGGED',
          updated_at: now,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.userId,
          action: 'UPDATE',
          resourceType: 'alumni.job.flagged',
          resourceId: row.id,
        },
        { tx },
      );
    });
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_DESTINATION_INVALID,
      'Destination refused',
      {
        reason: verdict.reason,
      },
    );
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + HANDOFF_TOKEN_TTL_SECONDS * 1000);
  const handoff = await deps.prisma.$transaction(async (tx) => {
    const created = await tx.alumni_job_handoffs.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        posting_id: row.id,
        viewer_user_id: actor.userId,
        token_hash: createHash('sha256').update(token, 'utf8').digest('hex'),
        notice_version: ALUMNI_HANDOFF_NOTICE.version,
        expires_at: expiresAt,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.handoff.issued',
        resourceId: created.id,
      },
      { tx },
    );
    return created;
  });
  return {
    handoff_id: handoff.id,
    token,
    expires_at: expiresAt.toISOString(),
    notice_version: ALUMNI_HANDOFF_NOTICE.version,
    destination_url: verdict.value.normalized_url,
    replayed: false,
  };
}

export async function reportJobPosting(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  body: AlumniJobsReportDto,
  now: Date,
) {
  const { row } = await findVisiblePosting(deps, actor, postingId, now);
  const digest = alumniIntentDigest(
    'alumni.job.report',
    actor,
    postingId,
    body,
  );
  const prior = replayOrRefuse(
    await deps.prisma.alumni_job_reports.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  if (prior) return { report_id: prior.id, posting_id: row.id };
  const report = await deps.prisma.$transaction(async (tx) => {
    const created = await tx.alumni_job_reports.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: row.organization_id,
        posting_id: row.id,
        reporter_user_id: actor.userId,
        reason: body.reason,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.job.reported',
        resourceId: row.id,
      },
      { tx },
    );
    return created;
  });
  return { report_id: report.id, posting_id: row.id };
}
