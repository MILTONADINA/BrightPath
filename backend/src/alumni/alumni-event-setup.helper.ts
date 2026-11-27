import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  policyValuesComplete,
  replayVerdict,
} from '../common/graph-alumni-event-model-policy-helper';
import {
  assertOrganizationInScope,
  auditInTx,
  auditRefusal,
  intentDigest,
  intentReused,
  nowOf,
  refusal,
  scopedOrganizationIds,
  serializable,
  type AlumniEventContext,
  type AlumniEventDeps,
} from './alumni-event-model.helper';
import type {
  AlumniEventLocationValidateDto,
  AlumniEventPolicyCreateDto,
  AlumniEventPolicyVersionDto,
} from './dto/alumni-event-model.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-002 and FR-005 - validated locations and
 * versioned registration/capacity policies. Every value is school-supplied;
 * nothing is defaulted, and an absent value refuses (LB-07-VALUES).
 */

function policyValues(
  body: AlumniEventPolicyCreateDto | AlumniEventPolicyVersionDto,
) {
  const values = {
    capacity: body.capacity,
    windowStart: new Date(body.window_start),
    windowEnd: new Date(body.window_end),
    waitlistEnabled: body.waitlist_enabled,
    holdMinutes: body.hold_minutes,
  };
  const missing = policyValuesComplete(values);
  if (missing.length > 0) {
    throw refusal(
      ErrorCode.ALUMNI_EVENT_POLICY_VALUES_INVALID,
      'Registration policy values refused',
      {
        fields: missing,
      },
    );
  }
  return values;
}

function policyView(row: {
  id: string;
  policy_family_id: string;
  version: number;
  capacity: number;
  window_start: Date;
  window_end: Date;
  waitlist_enabled: boolean;
  hold_minutes: number;
  organization_id: string;
}) {
  return {
    policy_version_id: row.id,
    policy_id: row.policy_family_id,
    version: row.version,
    organization_id: row.organization_id,
    capacity: row.capacity,
    window_start: row.window_start,
    window_end: row.window_end,
    waitlist_enabled: row.waitlist_enabled,
    hold_minutes: row.hold_minutes,
  };
}

export async function createRegistrationPolicy(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  body: AlumniEventPolicyCreateDto,
) {
  const organizationId = assertOrganizationInScope(ctx, body.organization_id);
  const values = policyValues(body);
  const digest = intentDigest('policy.create', body);
  return serializable(deps, async (tx) => {
    const prior = await tx.alumni_event_registration_policies.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const verdict = replayVerdict(prior, digest);
    if (verdict === 'conflict') throw intentReused();
    if (prior && verdict === 'replay') return policyView(prior);
    const row = await tx.alumni_event_registration_policies.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        policy_family_id: randomUUID(),
        version: 1,
        capacity: values.capacity,
        window_start: values.windowStart,
        window_end: values.windowEnd,
        waitlist_enabled: values.waitlistEnabled,
        hold_minutes: values.holdMinutes,
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.event.policy.versioned',
      resourceId: row.id,
      organizationId,
      changes: { version: 1 },
    });
    return policyView(row);
  });
}

export async function versionRegistrationPolicy(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  policyId: string,
  body: AlumniEventPolicyVersionDto,
) {
  const values = policyValues(body);
  const digest = intentDigest('policy.version', { policyId, body });
  return serializable(deps, async (tx) => {
    const prior = await tx.alumni_event_registration_policies.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const verdict = replayVerdict(prior, digest);
    if (verdict === 'conflict') throw intentReused();
    if (prior && verdict === 'replay') return policyView(prior);
    const latest = await tx.alumni_event_registration_policies.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: { in: scopedOrganizationIds(ctx) },
        policy_family_id: policyId,
      },
      orderBy: { version: 'desc' },
    });
    if (!latest) throw refusal(ErrorCode.ALUMNI_EVENT_NOT_FOUND, 'Not found');
    if (latest.version !== body.expected_version) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_POLICY_VERSION_STALE,
        'Policy version is stale',
        {
          expected_version: body.expected_version,
          current_version: latest.version,
        },
      );
    }
    const row = await tx.alumni_event_registration_policies.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: latest.organization_id,
        policy_family_id: latest.policy_family_id,
        version: latest.version + 1,
        capacity: values.capacity,
        window_start: values.windowStart,
        window_end: values.windowEnd,
        waitlist_enabled: values.waitlistEnabled,
        hold_minutes: values.holdMinutes,
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.event.policy.versioned',
      resourceId: row.id,
      organizationId: latest.organization_id,
      changes: { version: row.version },
    });
    return policyView(row);
  });
}

/**
 * FR-002: a location is a school-scoped venue reference that the venue
 * authority resolves. External validation is undecided (O-46-1 (d)): refused.
 */
export async function validateEventLocation(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  body: AlumniEventLocationValidateDto,
) {
  const organizationId = assertOrganizationInScope(ctx, body.organization_id);
  if (body.kind !== 'SCHOOL_VENUE' || !body.venue_ref) {
    await auditRefusal(
      deps,
      ctx,
      'location.validate',
      'external_location_refused',
    );
    throw refusal(
      ErrorCode.ALUMNI_EVENT_LOCATION_UNVALIDATED,
      'Only school venue references can be validated',
      {
        reason:
          body.kind === 'EXTERNAL'
            ? 'external_validation_undecided'
            : 'venue_ref_required',
      },
    );
  }
  const venueRef = body.venue_ref;
  const digest = intentDigest('location.validate', body);
  const prior = await deps.prisma.alumni_event_locations.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
  });
  const verdict = replayVerdict(prior, digest);
  if (verdict === 'conflict') throw intentReused();
  if (prior && verdict === 'replay')
    return { location_ref_id: prior.id, kind: prior.kind };
  const venue = await deps.ports.schoolVenue(
    ctx.tenantId,
    organizationId,
    venueRef,
  );
  if (!venue) {
    await auditRefusal(deps, ctx, 'location.validate', 'venue_unresolved');
    throw refusal(
      ErrorCode.ALUMNI_EVENT_LOCATION_UNVALIDATED,
      'Venue reference does not resolve',
    );
  }
  return serializable(deps, async (tx) => {
    const row = await tx.alumni_event_locations.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        kind: 'SCHOOL_VENUE',
        venue_ref: venueRef,
        display_name: venue.display_name.slice(0, 200),
        validated_at: nowOf(deps),
        validation_method: 'school_venue_registry',
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.event.location.validated',
      resourceId: row.id,
      organizationId,
    });
    return { location_ref_id: row.id, kind: row.kind };
  });
}
