import { randomUUID } from 'node:crypto';
import { DomainException, ErrorCode } from '../common/errors';
import type { AlumniCommunicationPurpose } from '../common/capabilities/alumni-jobs-community.capabilities';
import type { AlumniCommunicationConsentDto } from './dto/alumni-jobs-community.dto';
import {
  alumniIntentDigest,
  replayOrRefuse,
  requireFlag,
  type AlumniJcActor,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';

/**
 * FR-005 / FR-006 / FR-007 purpose consent. One active consent per
 * (alumnus, purpose, channel); a grant with a new frequency supersedes the
 * active one, a withdrawal stamps `withdrawn_at`. Queued dispatches are NOT
 * edited here: the send-time re-check drops them (FR-006), and event or alumni
 * history is never touched.
 */

function projectConsent(row: {
  id: string;
  purpose: string;
  channel: string;
  max_per_period: number;
  period: string;
  receipt_id: string;
  granted_at: Date;
  withdrawn_at: Date | null;
}) {
  return {
    id: row.id,
    purpose: row.purpose,
    channel: row.channel,
    max_per_period: row.max_per_period,
    period: row.period,
    receipt_id: row.receipt_id,
    granted_at: row.granted_at.toISOString(),
    withdrawn_at: row.withdrawn_at ? row.withdrawn_at.toISOString() : null,
  };
}

export async function changePurposeConsent(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  purpose: AlumniCommunicationPurpose,
  body: AlumniCommunicationConsentDto,
  now: Date,
) {
  await requireFlag(deps, actor.tenantId, 'alumni.comms.enabled');
  const audience = await deps.ports.viewerAudience(
    actor.tenantId,
    actor.userId,
  );
  const alumniId = await deps.ports.viewerAlumniId(
    actor.tenantId,
    actor.userId,
  );
  if (!audience || !alumniId) {
    throw new DomainException(
      ErrorCode.ALUMNI_RELATIONSHIP_NOT_FOUND,
      'No alumni relationship',
    );
  }
  const org = audience.organization_id;
  const digest = alumniIntentDigest(
    'alumni.consent.change',
    actor,
    purpose,
    body,
  );
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: org,
    alumni_id: alumniId,
  };
  const prior = replayOrRefuse(
    await deps.prisma.alumni_purpose_consents.findFirst({
      where: { ...scope, intent_id: body.intent_id },
    }),
    digest,
  );
  if (prior)
    return {
      consent: projectConsent(prior),
      queued_affected: 0,
      replayed: true,
    };

  if (
    body.granted &&
    (body.max_per_period === undefined || body.period === undefined)
  ) {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_FREQUENCY_REQUIRED,
      'A frequency cap is required for a purpose consent',
    );
  }
  const active = await deps.prisma.alumni_purpose_consents.findFirst({
    where: { ...scope, purpose, channel: body.channel, withdrawn_at: null },
  });
  if (!body.granted && !active) {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_NOT_FOUND,
      'No active consent to withdraw',
    );
  }

  return deps.prisma.$transaction(async (tx) => {
    if (active) {
      await tx.alumni_purpose_consents.updateMany({
        where: { ...scope, id: active.id, withdrawn_at: null },
        data: { withdrawn_at: now },
      });
    }
    // Every change is a receipt row, so a withdrawal also has its own intent.
    const row = await tx.alumni_purpose_consents.create({
      data: {
        ...scope,
        purpose,
        channel: body.channel,
        max_per_period: body.granted
          ? body.max_per_period!
          : active!.max_per_period,
        period: body.granted ? body.period! : active!.period,
        receipt_id: randomUUID(),
        granted_at: now,
        withdrawn_at: body.granted ? null : now,
        intent_id: body.intent_id,
        intent_digest: digest,
      },
    });
    const queued = body.granted
      ? 0
      : await tx.alumni_newsletter_dispatches.count({
          where: {
            ...scope,
            purpose,
            channel: body.channel,
            status: 'QUEUED',
          },
        });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'UPDATE',
        resourceType: 'alumni.consent.changed',
        resourceId: row.id,
      },
      { tx },
    );
    return {
      consent: projectConsent(row),
      queued_affected: queued,
      replayed: false,
    };
  });
}
