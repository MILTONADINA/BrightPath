import { DomainException, ErrorCode } from '../common/errors';
import {
  ALUMNI_PAID_CHANNELS,
  type AlumniCommunicationChannel,
  type AlumniCommunicationPurpose,
  type AlumniFrequencyPeriod,
} from '../common/capabilities/alumni-jobs-community.capabilities';
import {
  dispatchVerdict,
  periodStart,
  type DispatchDropReason,
} from '../common/graph-alumni-jobs-community-policy-helper';
import {
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';

/**
 * FR-005..FR-007 / US-47.3 / US-47.4 durable dispatch. There is NO HTTP route
 * for dispatch (spec API table): these functions run only inside the durable
 * process (BPA-DURABLE-PROCESS) whose job principal carries the tenant and
 * leaf of the approving actor. Every check is repeated at send time; a drop is
 * recorded with its reason and audited, and event/alumni history is never
 * touched. A provider timeout leaves the dispatch INDETERMINATE, never SENT.
 */

export interface AlumniDispatchJob {
  tenantId: string;
  organizationId: string;
  approverUserId: string;
}

export const ALUMNI_DISPATCH_BATCH_MAX = 100;

async function costApprovalCurrent(
  deps: AlumniJcDeps,
  tenantId: string,
  organizationId: string,
  purpose: AlumniCommunicationPurpose,
  channel: AlumniCommunicationChannel,
  now: Date,
): Promise<boolean> {
  const approval = await deps.prisma.alumni_cost_owner_approvals.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      purpose,
      channel,
      revoked_at: null,
      approved_at: { lte: now },
      OR: [{ expires_at: null }, { expires_at: { gt: now } }],
    },
    select: { id: true },
  });
  return approval !== null;
}

async function recordDrop(
  deps: AlumniJcDeps,
  job: AlumniDispatchJob,
  dispatchId: string,
  reason: DispatchDropReason,
  now: Date,
): Promise<boolean> {
  return deps.prisma.$transaction(async (tx) => {
    const res = await tx.alumni_newsletter_dispatches.updateMany({
      where: {
        id: dispatchId,
        tenant_id: job.tenantId,
        organization_id: job.organizationId,
        status: 'QUEUED',
      },
      data: { status: 'DROPPED', dropped_reason: reason, decided_at: now },
    });
    if (res.count !== 1) return false;
    await deps.audit.logAwait(
      {
        tenantId: job.tenantId,
        userId: job.approverUserId,
        action: 'UPDATE',
        resourceType: 'alumni.dispatch.dropped',
        resourceId: dispatchId,
      },
      { tx },
    );
    return true;
  });
}

export async function runAlumniDispatchBatch(
  deps: AlumniJcDeps,
  job: AlumniDispatchJob,
  now: Date,
  limit = ALUMNI_DISPATCH_BATCH_MAX,
) {
  await requireFlag(deps, job.tenantId, 'alumni.comms.enabled');
  const scope = {
    tenant_id: job.tenantId,
    organization_id: job.organizationId,
  };
  const rows = await deps.prisma.alumni_newsletter_dispatches.findMany({
    where: { ...scope, status: 'QUEUED' },
    orderBy: [{ enqueued_at: 'asc' }, { id: 'asc' }],
    take: Math.min(Math.max(limit, 1), ALUMNI_DISPATCH_BATCH_MAX),
  });
  const quiet = await deps.prisma.alumni_quiet_hours_policies.findFirst({
    where: { ...scope, effective_from: { lte: now } },
    orderBy: { effective_from: 'desc' },
  });
  const summary = { sent: 0, dropped: 0, indeterminate: 0, skipped: 0 };
  for (const row of rows) {
    const purpose = row.purpose as AlumniCommunicationPurpose;
    const channel = row.channel as AlumniCommunicationChannel;
    const consent = row.consent_id
      ? await deps.prisma.alumni_purpose_consents.findFirst({
          where: { ...scope, id: row.consent_id, alumni_id: row.alumni_id },
        })
      : null;
    const sentInPeriod = consent
      ? await deps.prisma.alumni_newsletter_dispatches.count({
          where: {
            ...scope,
            alumni_id: row.alumni_id,
            purpose,
            channel,
            status: 'SENT',
            decided_at: {
              gte: periodStart(consent.period as AlumniFrequencyPeriod, now),
            },
          },
        })
      : 0;
    const newsletter = row.newsletter_id
      ? await deps.prisma.alumni_newsletters.findFirst({
          where: { ...scope, id: row.newsletter_id },
          select: { status: true },
        })
      : null;
    const verdict = dispatchVerdict(
      {
        purpose,
        channel,
        urgent: row.urgent,
        consent: consent
          ? {
              purpose: consent.purpose as AlumniCommunicationPurpose,
              channel: consent.channel as AlumniCommunicationChannel,
              max_per_period: consent.max_per_period,
              period: consent.period as AlumniFrequencyPeriod,
              withdrawn_at: consent.withdrawn_at,
            }
          : null,
        sent_in_period: sentInPeriod,
        content_approved: newsletter?.status === 'APPROVED',
        emergency_authorized: row.emergency_authorized_by !== null,
        quiet_hours: quiet
          ? {
              timezone: quiet.timezone,
              start_minute: quiet.start_minute,
              end_minute: quiet.end_minute,
            }
          : null,
        cost_approval_current: await costApprovalCurrent(
          deps,
          job.tenantId,
          job.organizationId,
          purpose,
          channel,
          now,
        ),
        provider_approved: await deps.ports.providerApproved(
          job.tenantId,
          channel,
        ),
      },
      now,
    );
    if (!verdict.send) {
      if (await recordDrop(deps, job, row.id, verdict.reason, now))
        summary.dropped += 1;
      else summary.skipped += 1;
      continue;
    }
    // Claim before the provider call so a duplicate trigger sends once.
    const claim = await deps.prisma.alumni_newsletter_dispatches.updateMany({
      where: { ...scope, id: row.id, status: 'QUEUED' },
      data: { status: 'SENDING' },
    });
    if (claim.count !== 1) {
      summary.skipped += 1;
      continue;
    }
    const outcome = await deps.ports.deliver(job.tenantId, row.id, channel);
    await deps.prisma.$transaction(async (tx) => {
      await tx.alumni_newsletter_dispatches.updateMany({
        where: { ...scope, id: row.id, status: 'SENDING' },
        data: { status: outcome, decided_at: now },
      });
      await deps.audit.logAwait(
        {
          tenantId: job.tenantId,
          userId: job.approverUserId,
          action: 'UPDATE',
          resourceType:
            outcome === 'SENT'
              ? 'alumni.dispatch.sent'
              : 'alumni.dispatch.indeterminate',
          resourceId: row.id,
        },
        { tx },
      );
    });
    if (outcome === 'SENT') summary.sent += 1;
    else summary.indeterminate += 1;
  }
  return summary;
}

export interface AlumniPurposeMessageInput {
  organization_id: string;
  purpose: Exclude<AlumniCommunicationPurpose, 'NEWSLETTER'>;
  channel: AlumniCommunicationChannel;
  urgent: boolean;
  reference_id: string;
  alumni_ids: string[];
}

/**
 * US-47.4 enqueue for reminder, emergency and fundraising messages. Urgency
 * needs the distinct `alumni.comms.emergency` capability (refusal audited);
 * a paid channel needs a current cost-owner approval before anything queues;
 * a recipient without consent for THIS purpose and channel is dropped as
 * `consent_missing`, so a reminder opt-in never carries fundraising.
 */
export async function enqueuePurposeMessage(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  input: AlumniPurposeMessageInput,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.comms.enabled');
  const org = input.organization_id;
  if (input.alumni_ids.length > ALUMNI_DISPATCH_BATCH_MAX) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Too many recipients in one batch',
    );
  }
  const wantsEmergency = input.urgent || input.purpose === 'EMERGENCY';
  // Ordinary outreach can never be marked urgent, whoever asks.
  const ordinaryMarkedUrgent = input.urgent && input.purpose !== 'EMERGENCY';
  if (
    ordinaryMarkedUrgent ||
    (wantsEmergency &&
      !(await deps.ports.hasCapability(
        actor.tenantId,
        actor.userId,
        org,
        'alumni.comms.emergency',
      )))
  ) {
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.comms.urgent_refused',
      },
      { failClosed: true },
    );
    throw new DomainException(
      ErrorCode.ALUMNI_EMERGENCY_CAPABILITY_REQUIRED,
      'Emergency authority is required',
    );
  }
  if (
    ALUMNI_PAID_CHANNELS.includes(input.channel) &&
    !(await costApprovalCurrent(
      deps,
      actor.tenantId,
      org,
      input.purpose,
      input.channel,
      now,
    ))
  ) {
    throw new DomainException(
      ErrorCode.ALUMNI_COST_APPROVAL_REQUIRED,
      'Cost-owner approval is required',
    );
  }
  const scope = { tenant_id: actor.tenantId, organization_id: org };
  // id is unique, so a read bounded by the requested ids (capped above at
  // ALUMNI_DISPATCH_BATCH_MAX) returns every in-scope recipient: the tallies
  // below cover the whole request, never a prefix of it.
  const alumniIds = input.alumni_ids;
  const recipients = await deps.prisma.alumni.findMany({
    where: {
      id: { in: alumniIds },
      tenant_id: actor.tenantId,
      students: { is: { organization_id: org } },
    },
    select: { id: true },
    take: alumniIds.length,
  });
  const consents = await deps.prisma.alumni_purpose_consents.findMany({
    where: {
      ...scope,
      alumni_id: { in: recipients.map((r) => r.id) },
      purpose: input.purpose,
      channel: input.channel,
      withdrawn_at: null,
    },
    select: { id: true, alumni_id: true },
    // One active consent per recipient (partial unique index) is all the
    // dispatch needs, so a complete read never exceeds the batch maximum.
    distinct: ['alumni_id'],
    orderBy: [{ alumni_id: 'asc' }, { id: 'asc' }],
    take: ALUMNI_DISPATCH_BATCH_MAX + 1,
  });
  if (consents.length >= ALUMNI_DISPATCH_BATCH_MAX + 1) {
    throw new DomainException(
      ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE,
      'Recipient consents could not be read completely',
    );
  }
  const consentedCount = consents.length;
  const byAlumnus = new Map(consents.map((c) => [c.alumni_id, c.id]));
  return deps.prisma.$transaction(async (tx) => {
    const created = await tx.alumni_newsletter_dispatches.createMany({
      data: recipients.map((r) => {
        const consentId = byAlumnus.get(r.id) ?? null;
        return {
          ...scope,
          alumni_id: r.id,
          consent_id: consentId,
          purpose: input.purpose,
          channel: input.channel,
          urgent: input.urgent,
          emergency_authorized_by: wantsEmergency ? actor.userId : null,
          status: consentId ? 'QUEUED' : 'DROPPED',
          dropped_reason: consentId ? null : 'consent_missing',
          job_key: `${input.reference_id}:${r.id}:${input.purpose}:${input.channel}`,
          enqueued_at: now,
          decided_at: consentId ? null : now,
        };
      }),
      skipDuplicates: true,
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.comms.enqueued',
      },
      { tx },
    );
    return {
      enqueued: created.count,
      queued: consentedCount,
      dropped_consent_missing: recipients.length - consentedCount,
    };
  });
}
