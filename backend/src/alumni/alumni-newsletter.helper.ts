import { DomainException, ErrorCode } from '../common/errors';
import type {
  AlumniNewsletterApproveDto,
  AlumniNewsletterComposeDto,
} from './dto/alumni-jobs-community.dto';
import {
  alumniIntentDigest,
  replayOrRefuse,
  requireCapability,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';

/**
 * FR-005 / US-47.3 newsletters. Content is only approved institutional, event
 * and achievement blocks (closed enum on the DTO). Approval needs the separate
 * `alumni.newsletter.approve` capability and enqueues one dispatch per active
 * NEWSLETTER purpose consent; general alumni membership enqueues nothing.
 * Sending happens only in the durable dispatch job (no HTTP route).
 */

const ENQUEUE_CHUNK = 500;

export async function composeNewsletter(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  body: AlumniNewsletterComposeDto,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.comms.enabled');
  const org = body.organization_id;
  await requireCapability(deps, actor, org, 'alumni.newsletter.compose');
  if (body.items.length === 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_NEWSLETTER_CONTENT_EMPTY,
      'A newsletter needs content',
    );
  }
  const digest = alumniIntentDigest(
    'alumni.newsletter.compose',
    actor,
    null,
    body,
  );
  const prior = replayOrRefuse(
    await deps.prisma.alumni_newsletters.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: org,
        intent_id: body.intent_id,
      },
    }),
    digest,
  );
  if (prior)
    return { id: prior.id, status: prior.status, version: prior.version };
  return deps.prisma.$transaction(async (tx) => {
    const newsletter = await tx.alumni_newsletters.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: org,
        title: body.title,
        status: 'DRAFT',
        composed_by_user_id: actor.userId,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    await tx.alumni_newsletter_items.createMany({
      data: body.items.map((item, position) => ({
        tenant_id: actor.tenantId,
        organization_id: org,
        newsletter_id: newsletter.id,
        kind: item.kind,
        body: item.body,
        position,
      })),
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.newsletter.composed',
        resourceId: newsletter.id,
      },
      { tx },
    );
    return {
      id: newsletter.id,
      status: newsletter.status,
      version: newsletter.version,
    };
  });
}

export async function approveNewsletter(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  newsletterId: string,
  body: AlumniNewsletterApproveDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.comms.enabled');
  const newsletter = await deps.prisma.alumni_newsletters.findFirst({
    where: { id: newsletterId, tenant_id: actor.tenantId },
  });
  if (!newsletter) {
    throw new DomainException(
      ErrorCode.ALUMNI_NEWSLETTER_NOT_FOUND,
      'Newsletter not found',
    );
  }
  const org = newsletter.organization_id;
  await requireCapability(deps, actor, org, 'alumni.newsletter.approve');
  const digest = alumniIntentDigest(
    'alumni.newsletter.approve',
    actor,
    newsletterId,
    body,
  );
  if (newsletter.approve_intent_id === body.intent_id) {
    replayOrRefuse(
      { intent_digest: newsletter.approve_intent_digest ?? '' },
      digest,
    );
    return {
      id: newsletter.id,
      status: newsletter.status,
      version: newsletter.version,
      queued: null,
    };
  }
  return deps.prisma.$transaction(async (tx) => {
    const updated = await tx.alumni_newsletters.updateMany({
      where: {
        id: newsletterId,
        tenant_id: actor.tenantId,
        organization_id: org,
        status: 'DRAFT',
        version: body.expected_version,
      },
      data: {
        status: 'APPROVED',
        approved_by_user_id: actor.userId,
        approved_at: now,
        approve_intent_id: body.intent_id,
        approve_intent_digest: digest,
        version: { increment: 1 },
        updated_at: now,
      },
    });
    if (updated.count !== 1) {
      throw new DomainException(
        ErrorCode.ALUMNI_NEWSLETTER_VERSION_CONFLICT,
        'Newsletter changed since it was read',
      );
    }
    let queued = 0;
    let cursor: string | undefined;
    // Bounded chunks; only explicit NEWSLETTER purpose consents are audiences.
    for (;;) {
      const consents = await tx.alumni_purpose_consents.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          purpose: 'NEWSLETTER',
          withdrawn_at: null,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        orderBy: { id: 'asc' },
        take: ENQUEUE_CHUNK,
        select: { id: true, alumni_id: true, channel: true },
      });
      if (consents.length === 0) break;
      const created = await tx.alumni_newsletter_dispatches.createMany({
        data: consents.map((c) => ({
          tenant_id: actor.tenantId,
          organization_id: org,
          newsletter_id: newsletterId,
          alumni_id: c.alumni_id,
          consent_id: c.id,
          purpose: 'NEWSLETTER',
          channel: c.channel,
          urgent: false,
          status: 'QUEUED',
          job_key: `${newsletterId}:${c.alumni_id}:NEWSLETTER:${c.channel}`,
          enqueued_at: now,
        })),
        skipDuplicates: true,
      });
      queued += created.count;
      if (consents.length < ENQUEUE_CHUNK) break;
      cursor = consents[consents.length - 1].id;
    }
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.newsletter.approved',
        resourceId: newsletterId,
      },
      { tx },
    );
    return {
      id: newsletterId,
      status: 'APPROVED',
      version: body.expected_version + 1,
      queued,
    };
  });
}
