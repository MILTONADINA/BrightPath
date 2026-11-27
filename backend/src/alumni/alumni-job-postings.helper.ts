import { DomainException, ErrorCode } from '../common/errors';
import {
  canModerate,
  findForbiddenKeys,
  FORBIDDEN_APPLICATION_KEYS,
  FORBIDDEN_CLAIM_KEYS,
  UNSOLICITED_CONTACT_KEYS,
} from '../common/graph-alumni-jobs-community-policy-helper';
import type {
  AlumniJobsCreatePostingDto,
  AlumniJobsModerationDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniIntentDigest,
  emitAlumniSignal,
  replayOrRefuse,
  requireCapability,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import {
  checkJobDestination,
  recordDestinationValidation,
} from './alumni-job-destination.helper';

/**
 * FR-001 / FR-002 / FR-003 posting lifecycle: draft by a verified poster with
 * `alumni.job.post` in their own leaf; moderation by a different principal
 * with `alumni.job.moderate` under CAS. Nothing here can make a posting
 * visible without APPROVED moderation, a current destination and an expiry.
 */

/** FR-002 / FR-004 / US-47.1 server-side guards; the whitelist pipe refuses first. */
export function assertNoForbiddenPostingKeys(
  tenantId: string,
  body: unknown,
): void {
  if (findForbiddenKeys(body, FORBIDDEN_APPLICATION_KEYS).length > 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_APPLICATION_UNSUPPORTED,
      'BrightPath does not collect CVs or application data',
    );
  }
  if (findForbiddenKeys(body, FORBIDDEN_CLAIM_KEYS).length > 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_CLAIM_REFUSED,
      'Qualification, safety or hiring claims are not accepted',
    );
  }
  if (findForbiddenKeys(body, UNSOLICITED_CONTACT_KEYS).length > 0) {
    emitAlumniSignal('unsolicited_contact_denied', tenantId);
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_UNSOLICITED_CONTACT,
      'Direct contact with alumni is not permitted',
    );
  }
}

export async function createJobPosting(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  body: AlumniJobsCreatePostingDto,
  now: Date,
) {
  assertNoForbiddenPostingKeys(actor.tenantId, body);
  await requireFlag(deps, actor.tenantId, 'alumni.jobs.enabled');
  const org = body.organization_id;
  await requireCapability(deps, actor, org, 'alumni.job.post');
  if (!(await deps.ports.posterVerified(actor.tenantId, actor.userId, org))) {
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_POSTER_UNVERIFIED,
      'Poster is not verified',
    );
  }
  const expiresAt = new Date(body.expires_at);
  if (!(expiresAt.getTime() > now.getTime())) {
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_EXPIRY_INVALID,
      'Expiry must be in the future',
    );
  }
  if (
    body.audience_graduation_years.length +
      body.audience_programme_ids.length ===
    0
  ) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'An audience is required',
    );
  }
  const digest = alumniIntentDigest('alumni.job.post', actor, null, body);
  const prior = replayOrRefuse(
    await deps.prisma.alumni_job_postings.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: org,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  if (prior) return projectPostingForStaff(prior);

  const verdict = await checkJobDestination(
    deps.ports,
    actor.tenantId,
    org,
    body.destination_url,
  );
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_DESTINATION_INVALID,
      'Destination refused',
      {
        reason: verdict.reason,
      },
    );
  }
  const posting = await deps.prisma.$transaction(async (tx) => {
    const validation = await recordDestinationValidation(
      tx,
      { tenantId: actor.tenantId, organizationId: org, userId: actor.userId },
      body.destination_url,
      verdict,
      now,
    );
    const row = await tx.alumni_job_postings.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: org,
        poster_user_id: actor.userId,
        poster_verified: true,
        title: body.title,
        company: body.company,
        description: body.description,
        destination_url: verdict.value.normalized_url,
        destination_validation_id: validation.id,
        destination_result: 'VALID',
        audience_graduation_years: body.audience_graduation_years,
        audience_programme_ids: body.audience_programme_ids,
        expires_at: expiresAt,
        moderation_state: 'PENDING',
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.job.posted',
        resourceId: row.id,
      },
      { tx },
    );
    return row;
  });
  return projectPostingForStaff(posting);
}

export async function moderateJobPosting(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  postingId: string,
  body: AlumniJobsModerationDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.jobs.enabled');
  const posting = await deps.prisma.alumni_job_postings.findFirst({
    where: { id: postingId, tenant_id: actor.tenantId },
  });
  if (!posting)
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_NOT_FOUND,
      'Posting not found',
    );
  await requireCapability(
    deps,
    actor,
    posting.organization_id,
    'alumni.job.moderate',
  );
  if (!canModerate(posting.poster_user_id, actor.userId)) {
    throw new DomainException(
      ErrorCode.ALUMNI_JOB_SELF_MODERATION,
      'A poster cannot moderate their own posting',
    );
  }
  const digest = alumniIntentDigest(
    'alumni.job.moderate',
    actor,
    postingId,
    body,
  );
  const prior = replayOrRefuse(
    await deps.prisma.alumni_job_moderation_decisions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: posting.organization_id,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  if (prior)
    return {
      posting_id: postingId,
      decision: prior.decision,
      version: prior.posting_version + 1,
    };

  let destinationResult = posting.destination_result;
  if (body.decision === 'APPROVED') {
    const verdict = await checkJobDestination(
      deps.ports,
      actor.tenantId,
      posting.organization_id,
      posting.destination_url,
    );
    destinationResult = verdict.ok ? 'VALID' : 'DENIED';
    if (!verdict.ok) {
      throw new DomainException(
        ErrorCode.ALUMNI_JOB_DESTINATION_INVALID,
        'Destination refused',
        {
          reason: verdict.reason,
        },
      );
    }
  }
  return deps.prisma.$transaction(async (tx) => {
    const updated = await tx.alumni_job_postings.updateMany({
      where: {
        id: postingId,
        tenant_id: actor.tenantId,
        organization_id: posting.organization_id,
        version: body.expected_version,
      },
      data: {
        moderation_state: body.decision,
        destination_result: destinationResult,
        version: { increment: 1 },
        updated_at: now,
      },
    });
    if (updated.count !== 1) {
      throw new DomainException(
        ErrorCode.ALUMNI_JOB_VERSION_CONFLICT,
        'Posting changed since it was read',
      );
    }
    await tx.alumni_job_moderation_decisions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: posting.organization_id,
        posting_id: postingId,
        moderator_user_id: actor.userId,
        decision: body.decision,
        reason: body.reason,
        posting_version: body.expected_version,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.job.moderated',
        resourceId: postingId,
      },
      { tx },
    );
    return {
      posting_id: postingId,
      decision: body.decision,
      version: body.expected_version + 1,
    };
  });
}

export function projectPostingForStaff(row: {
  id: string;
  organization_id: string;
  title: string;
  company: string;
  moderation_state: string;
  destination_result: string;
  expires_at: Date;
  version: number;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title: row.title,
    company: row.company,
    moderation_state: row.moderation_state,
    destination_result: row.destination_result,
    expires_at: row.expires_at.toISOString(),
    version: row.version,
  };
}
