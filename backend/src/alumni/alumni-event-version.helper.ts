import { Prisma, type alumni_event_versions } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_EVENT_AUDIENCE_RULE_VERSION,
  forbiddenEventKeys,
  publicationVerdict,
  replayVerdict,
} from '../common/graph-alumni-event-model-policy-helper';
import { timezoneRuleVersion } from './alumni-event-local-time.helper';
import {
  assertOrganizationInScope,
  auditInTx,
  auditRefusal,
  intentDigest,
  intentReused,
  loadScopedEvent,
  refusal,
  schoolTimezone,
  scopedOrganizationIds,
  serializable,
  type AlumniEventContext,
  type AlumniEventDeps,
  type AlumniEventTx,
} from './alumni-event-model.helper';
import { carryActiveReservations } from './alumni-reservation-transition.helper';
import type {
  AlumniEventCreateDto,
  AlumniEventListQueryDto,
  AlumniEventUpdateDto,
} from './dto/alumni-event-model.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-001..FR-006 - versioned event records.
 *
 * Every change appends a version; publication binds one exact version after
 * the interval, location and policy contracts all hold. The client sends no
 * audience, URL, password, payment flag, capacity or free-text location.
 */

type VersionFields = Pick<
  AlumniEventUpdateDto,
  | 'title'
  | 'event_type'
  | 'description'
  | 'local_start'
  | 'local_end'
  | 'location_ref_id'
  | 'policy_version_id'
  | 'fee_obligation_ref'
  | 'provider_session_ref'
>;

export function eventView(
  event: {
    id: string;
    organization_id: string | null;
    model_state: string | null;
    current_version: number | null;
    published_version: number | null;
  },
  version: alumni_event_versions | null,
) {
  return {
    event_id: event.id,
    organization_id: event.organization_id,
    state: event.model_state,
    current_version: event.current_version,
    published_version: event.published_version,
    version,
  };
}

function refuseForbiddenKeys(body: object): void {
  const forbidden = forbiddenEventKeys(body);
  if (forbidden.length > 0) {
    throw refusal(ErrorCode.ALUMNI_EVENT_FIELD_FORBIDDEN, 'Field not allowed', {
      fields: forbidden,
    });
  }
}

/** FR-002, FR-004, FR-005, FR-006: every reference must resolve inside the leaf school. */
async function assertReferences(
  deps: AlumniEventDeps,
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  organizationId: string,
  fields: VersionFields,
): Promise<void> {
  if (fields.provider_session_ref) {
    await auditRefusal(deps, ctx, 'event.version', 'provider_session_disabled');
    throw refusal(
      ErrorCode.ALUMNI_EVENT_PROVIDER_SESSION_DISABLED,
      'Virtual sessions are not enabled',
    );
  }
  const scope = { tenant_id: ctx.tenantId, organization_id: organizationId };
  if (fields.location_ref_id) {
    const location = await tx.alumni_event_locations.findFirst({
      where: { id: fields.location_ref_id, ...scope },
      select: { id: true },
    });
    if (!location) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_LOCATION_UNVALIDATED,
        'Location reference is not validated',
      );
    }
  }
  if (fields.policy_version_id) {
    const policy = await tx.alumni_event_registration_policies.findFirst({
      where: { id: fields.policy_version_id, ...scope },
      select: { id: true },
    });
    if (!policy) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_POLICY_REQUIRED,
        'Registration policy version not found',
      );
    }
  }
  if (fields.fee_obligation_ref) {
    const obligation = await deps.ports.feeObligation(
      ctx.tenantId,
      organizationId,
      fields.fee_obligation_ref,
    );
    if (!obligation) {
      await auditRefusal(
        deps,
        ctx,
        'event.version',
        'fee_obligation_unresolved',
      );
      throw refusal(
        ErrorCode.ALUMNI_EVENT_FEE_OBLIGATION_UNRESOLVED,
        'Fee obligation does not resolve in the finance ledger',
      );
    }
  }
}

function localDateOf(localStart: string | null | undefined): Date | null {
  return localStart
    ? new Date(`${localStart.slice(0, 10)}T00:00:00.000Z`)
    : null;
}

export async function createAlumniEvent(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  body: AlumniEventCreateDto,
) {
  refuseForbiddenKeys(body);
  const organizationId = assertOrganizationInScope(ctx, body.organization_id);
  const digest = intentDigest('event.create', body);
  return serializable(deps, async (tx) => {
    const prior = await tx.alumni_event_versions.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const verdict = replayVerdict(prior, digest);
    if (verdict === 'conflict') throw intentReused();
    if (prior && verdict === 'replay') {
      const event = await loadScopedEvent(tx, ctx, prior.event_id);
      return eventView(event, prior);
    }
    await assertReferences(deps, tx, ctx, organizationId, body);
    const eventDate = localDateOf(body.local_start);
    if (!eventDate) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_PUBLICATION_REFUSED,
        'A school-local start is required',
        {
          missing: ['interval_contract'],
          interval_code: 'local_time_missing',
        },
      );
    }
    const event = await tx.alumni_events.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        event_name: body.title,
        description: body.description ?? null,
        event_date: eventDate,
        model_state: 'DRAFT',
        current_version: 1,
      },
    });
    const version = await tx.alumni_event_versions.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: organizationId,
        event_id: event.id,
        version: 1,
        title: body.title,
        event_type: body.event_type,
        description: body.description ?? null,
        local_start: body.local_start ?? null,
        local_end: body.local_end ?? null,
        timezone: await schoolTimezone(tx, ctx.tenantId),
        location_ref_id: body.location_ref_id ?? null,
        audience_rule_version: ALUMNI_EVENT_AUDIENCE_RULE_VERSION,
        policy_version_id: body.policy_version_id ?? null,
        fee_obligation_ref: body.fee_obligation_ref ?? null,
        state: 'DRAFT',
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'CREATE',
      resourceType: 'alumni.event.created',
      resourceId: event.id,
      organizationId,
      changes: { version: 1 },
    });
    return eventView(event, version);
  });
}

export async function updateAlumniEvent(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  body: AlumniEventUpdateDto,
) {
  refuseForbiddenKeys(body);
  const digest = intentDigest('event.update', { eventId, body });
  return serializable(deps, async (tx) => {
    const event = await loadScopedEvent(tx, ctx, eventId);
    const prior = await tx.alumni_event_versions.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: body.intent_id },
    });
    const verdict = replayVerdict(prior, digest);
    if (verdict === 'conflict') throw intentReused();
    if (prior && verdict === 'replay') return eventView(event, prior);
    if (event.current_version !== body.expected_version) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_VERSION_STALE,
        'Event version is stale',
        {
          expected_version: body.expected_version,
          current_version: event.current_version,
        },
      );
    }
    const current = await tx.alumni_event_versions.findFirstOrThrow({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        version: body.expected_version,
      },
    });
    const pick = <K extends keyof VersionFields>(key: K) =>
      body[key] !== undefined ? body[key] : (current[key] as VersionFields[K]);
    const next: VersionFields = {
      title: pick('title'),
      event_type: pick('event_type'),
      description: pick('description'),
      local_start: pick('local_start'),
      local_end: pick('local_end'),
      location_ref_id: pick('location_ref_id'),
      policy_version_id: pick('policy_version_id'),
      fee_obligation_ref: pick('fee_obligation_ref'),
      provider_session_ref: body.provider_session_ref,
    };
    await assertReferences(deps, tx, ctx, event.organization_id, next);
    const nextVersion = body.expected_version + 1;
    const moved = await tx.alumni_events.updateMany({
      where: {
        id: event.id,
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        current_version: body.expected_version,
      },
      data: {
        current_version: nextVersion,
        event_name: next.title ?? current.title,
        event_date: localDateOf(next.local_start) ?? undefined,
        updated_at: new Date(),
      },
    });
    if (moved.count !== 1) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_VERSION_STALE,
        'Event version is stale',
      );
    }
    const version = await tx.alumni_event_versions.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        version: nextVersion,
        title: next.title ?? current.title,
        event_type: next.event_type ?? current.event_type,
        description: next.description ?? null,
        local_start: next.local_start ?? null,
        local_end: next.local_end ?? null,
        timezone: await schoolTimezone(tx, ctx.tenantId),
        location_ref_id: next.location_ref_id ?? null,
        audience_rule_version: ALUMNI_EVENT_AUDIENCE_RULE_VERSION,
        policy_version_id: next.policy_version_id ?? null,
        fee_obligation_ref: next.fee_obligation_ref ?? null,
        state: 'DRAFT',
        intent_id: body.intent_id,
        request_digest: digest,
        created_by: ctx.actorUserId,
      },
    });
    await auditInTx(deps, tx, ctx, {
      action: 'UPDATE',
      resourceType: 'alumni.event.versioned',
      resourceId: event.id,
      organizationId: event.organization_id,
      changes: { version: nextVersion },
    });
    return eventView({ ...event, current_version: nextVersion }, version);
  });
}

/** FR-001/FR-002/FR-005: publish the exact version, or name every missing contract. */
export async function publishAlumniEventVersion(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
  versionNo: number,
  intentId: string,
) {
  const digest = intentDigest('event.publish', {
    eventId,
    versionNo,
    intentId,
  });
  return serializable(deps, async (tx) => {
    const event = await loadScopedEvent(tx, ctx, eventId);
    const version = await tx.alumni_event_versions.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        version: versionNo,
      },
    });
    if (!version) throw refusal(ErrorCode.ALUMNI_EVENT_NOT_FOUND, 'Not found');
    if (version.publish_intent_id === intentId) {
      if (version.publish_digest !== digest) throw intentReused();
      return eventView(event, version);
    }
    if (version.publish_intent_id) throw intentReused();
    if (event.current_version !== versionNo) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_VERSION_STALE,
        'Only the current version can be published',
        {
          expected_version: versionNo,
          current_version: event.current_version,
        },
      );
    }
    const location = version.location_ref_id
      ? await tx.alumni_event_locations.findFirst({
          where: {
            id: version.location_ref_id,
            tenant_id: ctx.tenantId,
            organization_id: event.organization_id,
            kind: 'SCHOOL_VENUE',
          },
          select: { validated_at: true },
        })
      : null;
    const verdict = publicationVerdict({
      localStart: version.local_start,
      localEnd: version.local_end,
      timezone: version.timezone,
      ruleVersion: timezoneRuleVersion(),
      locationValidated: Boolean(location?.validated_at),
      policyVersionId: version.policy_version_id,
      providerSessionRef: version.provider_session_ref,
    });
    if (!verdict.ok) {
      await auditRefusal(deps, ctx, 'event.publish', verdict.missing.join('+'));
      throw refusal(
        ErrorCode.ALUMNI_EVENT_PUBLICATION_REFUSED,
        'Publication refused',
        {
          missing: verdict.missing,
          interval_code: verdict.intervalCode ?? null,
        },
      );
    }
    await tx.alumni_event_versions.updateMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
        event_id: event.id,
        state: 'PUBLISHED',
      },
      data: { state: 'SUPERSEDED' },
    });
    const published = await tx.alumni_event_versions.update({
      where: {
        id: version.id,
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
      },
      data: {
        state: 'PUBLISHED',
        start_utc: verdict.startUtc,
        end_utc: verdict.endUtc,
        timezone_calendar_version: verdict.timezoneCalendarVersion,
        published_at: new Date(),
        publish_intent_id: intentId,
        publish_digest: digest,
      },
    });
    await tx.alumni_events.updateMany({
      where: {
        id: event.id,
        tenant_id: ctx.tenantId,
        organization_id: event.organization_id,
      },
      data: {
        model_state: 'PUBLISHED',
        published_version: versionNo,
        updated_at: new Date(),
      },
    });
    const carried = await carryActiveReservations(deps, tx, ctx, {
      eventId: event.id,
      organizationId: event.organization_id,
      toVersion: versionNo,
      intentId,
      timezoneCalendarVersion: verdict.timezoneCalendarVersion,
      timezone: version.timezone as string,
    });
    await auditInTx(deps, tx, ctx, {
      action: 'UPDATE',
      resourceType: 'alumni.event.published',
      resourceId: event.id,
      organizationId: event.organization_id,
      changes: { version: versionNo, carried_reservations: carried },
    });
    return eventView(
      { ...event, model_state: 'PUBLISHED', published_version: versionNo },
      published,
    );
  });
}

/** Keyset page (<= 100) of leaf-scoped events, filtered by school-local date. */
export async function listAlumniEvents(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  query: AlumniEventListQueryDto,
) {
  const limit = Math.min(query.limit ?? 25, 100);
  const eventDate: Prisma.DateTimeFilter = {};
  if (query.from_local_date)
    eventDate.gte = new Date(`${query.from_local_date}T00:00:00.000Z`);
  if (query.to_local_date)
    eventDate.lte = new Date(`${query.to_local_date}T00:00:00.000Z`);
  const rows = await deps.prisma.alumni_events.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: { in: scopedOrganizationIds(ctx) },
      model_state: { not: null },
      archived_at: null,
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      ...(Object.keys(eventDate).length ? { event_date: eventDate } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
    select: {
      id: true,
      organization_id: true,
      model_state: true,
      current_version: true,
      published_version: true,
      event_name: true,
      event_date: true,
    },
  });
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

export async function getAlumniEvent(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  eventId: string,
) {
  const event = await loadScopedEvent(deps.prisma, ctx, eventId);
  const version = await deps.prisma.alumni_event_versions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      version: event.current_version ?? 0,
    },
  });
  return eventView(event, version);
}
