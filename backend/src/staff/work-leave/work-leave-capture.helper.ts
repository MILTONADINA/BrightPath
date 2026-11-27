import {
  WORK_LEAVE_CAPABILITIES as CAP,
  type WorkLeaveCapability,
} from '../../common/capabilities/work-and-leave.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  captureAdmission,
  OBSERVATION_SOURCES,
  verifyCardCapture,
  verifyQrCapture,
  type CaptureTrust,
  type ObservationSource,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  assertRecordInScope,
  assertSameDigest,
  findStaffInScope,
  isUniqueViolation,
  refuse,
  requestDigest,
  requireGrant,
  toDateOnly,
  type ScopedStaff,
  type WorkLeaveActor,
} from './work-leave-access.helper';
import type { WorkLeaveFullDeps } from './work-leave-deps.provider';
import { projectObservation } from './work-leave-time.helper';
import type {
  WorkLeaveCardObservationDto,
  WorkLeaveQrObservationDto,
  WorkLeaveRestrictedObservationDto,
} from './dto/work-leave-time.dto';

/**
 * FR-006..FR-009 / US-43.4 / US-43.5: optional capture channels.
 *
 * Each channel is its own admission: a capability grant AND an enabled
 * capture_capabilities row for the leaf school (LOCATION/BIOMETRIC also need
 * the impact-assessment and accessible-alternative ids; a DB CHECK enforces
 * the same). No row means off, and this build ships no operation that enables
 * a channel (O-43-1). Untrusted QR/card events (replay, wrong device, wrong or
 * reassigned person) create NO observation: the day stays an observation gap
 * and the attempt is audited with the code only.
 */

const CHANNEL_CAPABILITY: Record<ObservationSource, WorkLeaveCapability> = {
  MANUAL: CAP.CLOCK_MANUAL,
  QR: CAP.CLOCK_QR,
  CARD: CAP.CLOCK_CARD,
  LOCATION: CAP.CLOCK_LOCATION,
  BIOMETRIC: CAP.CLOCK_BIOMETRIC,
};

interface Admitted {
  staff: ScopedStaff;
  capabilityId: string;
}

async function admit(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  channel: ObservationSource,
  staffId: string,
): Promise<Admitted> {
  const scope = await requireGrant(deps, actor, CHANNEL_CAPABILITY[channel]);
  const staff = await findStaffInScope(
    deps.prisma,
    actor.tenantId,
    staffId,
    scope,
  );
  const setting = await deps.prisma.capture_capabilities.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: staff.organization_id,
      channel,
    },
  });
  if (!setting || !captureAdmission(channel, setting).ok) {
    // Signal `unresolved time capture or unauthorized monitoring`.
    return refuse(
      deps,
      actor,
      `time.capture.${channel.toLowerCase()}`,
      ErrorCode.WORK_LEAVE_CAPTURE_NOT_ADMITTED,
    );
  }
  return { staff, capabilityId: setting.id };
}

async function persistTrusted(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  channel: ObservationSource,
  admitted: Admitted,
  body: { intent_id: string; direction: string; work_date: string },
  extra: {
    ref: string | null;
    nonce: string | null;
    deviceTime: string | null;
  },
  digest: string,
) {
  const now = new Date();
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const row = await tx.time_observations.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: admitted.staff.organization_id,
          staff_id: admitted.staff.id,
          source: channel,
          direction: body.direction,
          // Authoritative server time; device skew is recorded, not trusted.
          observed_at: now,
          work_date: toDateOnly(body.work_date),
          uncertainty_seconds: 0,
          state: 'ACCEPTED',
          device_or_card_ref: extra.ref,
          device_skew_ms: extra.deviceTime
            ? now.getTime() - new Date(extra.deviceTime).getTime()
            : null,
          capture_nonce: extra.nonce,
          capture_capability_id: admitted.capabilityId,
          entered_by: actor.actorUserId,
          intent_id: body.intent_id,
          request_digest: digest,
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'CREATE',
          resourceType: 'time.observation.recorded',
          resourceId: row.id,
          schoolId: admitted.staff.organization_id,
        },
        { tx },
      );
      return projectObservation(row);
    });
  } catch (error) {
    // The nonce/read id was consumed concurrently: a replay, never a second event.
    if (isUniqueViolation(error))
      return untrusted(deps, actor, channel, 'UNTRUSTED_REPLAY');
    throw error;
  }
}

function untrusted(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  channel: ObservationSource,
  trust: CaptureTrust,
): Promise<never> {
  return refuse(
    deps,
    actor,
    `time.capture.${channel.toLowerCase()}.${trust.toLowerCase()}`,
    ErrorCode.WORK_LEAVE_CAPTURE_UNTRUSTED,
  );
}

async function replayed(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  intentId: string,
  digest: string,
) {
  const prior = await deps.prisma.time_observations.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  assertSameDigest(prior.request_digest, digest);
  return projectObservation(prior);
}

async function nonceUsed(
  deps: WorkLeaveFullDeps,
  tenantId: string,
  source: ObservationSource,
  nonce: string,
) {
  const hit = await deps.prisma.time_observations.findFirst({
    where: { tenant_id: tenantId, source, capture_nonce: nonce },
    select: { id: true },
  });
  return !!hit;
}

export async function recordQrObservation(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveQrObservationDto,
) {
  const admitted = await admit(deps, actor, 'QR', body.staff_id);
  const digest = requestDigest(body);
  const prior = await replayed(deps, actor, body.intent_id, digest);
  if (prior) return prior;
  const binding = await deps.ports.qr.binding(
    actor.tenantId,
    admitted.staff.organization_id,
    body.device_id,
  );
  const trust = verifyQrCapture({
    nonceAlreadyUsed: await nonceUsed(
      deps,
      actor.tenantId,
      'QR',
      body.qr_nonce,
    ),
    boundDeviceId: binding?.boundDeviceId ?? null,
    presentedDeviceId: body.device_id,
    boundStaffId: binding?.boundStaffId ?? null,
    claimedStaffId: admitted.staff.id,
  });
  if (trust !== 'TRUSTED') return untrusted(deps, actor, 'QR', trust);
  return persistTrusted(
    deps,
    actor,
    'QR',
    admitted,
    body,
    { ref: body.device_id, nonce: body.qr_nonce, deviceTime: body.device_time },
    digest,
  );
}

export async function recordCardObservation(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  body: WorkLeaveCardObservationDto,
) {
  const admitted = await admit(deps, actor, 'CARD', body.staff_id);
  const digest = requestDigest(body);
  const prior = await replayed(deps, actor, body.intent_id, digest);
  if (prior) return prior;
  const holder = await deps.ports.card.currentHolder(
    actor.tenantId,
    admitted.staff.organization_id,
    body.card_ref,
  );
  const trust = verifyCardCapture({
    readAlreadyUsed: await nonceUsed(
      deps,
      actor.tenantId,
      'CARD',
      body.read_id,
    ),
    currentHolderStaffId: holder,
    claimedStaffId: admitted.staff.id,
  });
  if (trust !== 'TRUSTED') return untrusted(deps, actor, 'CARD', trust);
  return persistTrusted(
    deps,
    actor,
    'CARD',
    admitted,
    body,
    { ref: body.card_ref, nonce: body.read_id, deviceTime: body.device_time },
    digest,
  );
}

/** FR-008 / FR-009: refused as not admitted unless both approval ids exist. */
export async function recordRestrictedObservation(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  channel: 'LOCATION' | 'BIOMETRIC',
  body: WorkLeaveRestrictedObservationDto,
) {
  const admitted = await admit(deps, actor, channel, body.staff_id);
  const digest = requestDigest({ channel, ...body });
  const prior = await replayed(deps, actor, body.intent_id, digest);
  if (prior) return prior;
  return persistTrusted(
    deps,
    actor,
    channel,
    admitted,
    body,
    { ref: null, nonce: null, deviceTime: null },
    digest,
  );
}

/** Effective channel settings for one leaf school; absent row = off. */
export async function readCaptureCapabilities(
  deps: WorkLeaveFullDeps,
  actor: WorkLeaveActor,
  organizationId: string,
) {
  const scope = await requireGrant(deps, actor, CAP.CAPTURE_READ);
  assertRecordInScope(scope, organizationId);
  const rows = await deps.prisma.capture_capabilities.findMany({
    where: { tenant_id: actor.tenantId, organization_id: organizationId },
    take: OBSERVATION_SOURCES.length,
  });
  return {
    organization_id: organizationId,
    channels: OBSERVATION_SOURCES.map((channel) => {
      const row = rows.find((r) => r.channel === channel);
      const enabled =
        channel === 'MANUAL'
          ? true
          : !!row && captureAdmission(channel, row).ok;
      return {
        channel,
        enabled,
        requires:
          channel === 'LOCATION' || channel === 'BIOMETRIC'
            ? 'Requires impact assessment and accessible alternative'
            : null,
      };
    }),
  };
}
