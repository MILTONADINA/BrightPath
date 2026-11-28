import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeAudit, shapeDb, type ShapeDb } from './alumni-shape.spec-helper';
import type {
  AlumniEventContext,
  AlumniEventDeps,
} from './alumni-event-model.helper';
import {
  createRegistrationPolicy,
  validateEventLocation,
} from './alumni-event-setup.helper';
import {
  createAlumniEvent,
  publishAlumniEventVersion,
} from './alumni-event-version.helper';

/**
 * INV-CONTRACT-023 world for the alumni event response-shape specs: a
 * schema-exact in-memory database, configured ports and the helpers that
 * create the policy, the location and a published event in order.
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const ALUMNUS = '66666666-6666-4666-8666-666666666666';
export const NOW = new Date('2026-06-15T10:00:00Z');

export interface EventShapeWorld {
  db: ShapeDb;
  deps: AlumniEventDeps;
  ctx: AlumniEventContext;
}

export function eventShapeWorld(): EventShapeWorld {
  const db = shapeDb(ALUMNI_COLUMNS);
  db.seed('tenants', { id: TENANT, timezone: 'Africa/Nairobi' });
  db.seed('alumni', {
    id: ALUMNUS,
    tenant_id: TENANT,
    graduation_year: 2020,
    students: { organization_id: SCHOOL },
  });
  const deps = {
    prisma: db.prisma,
    audit: shapeAudit(),
    grants: {} as never,
    now: () => NOW,
    ports: {
      schoolVenue: () => Promise.resolve({ display_name: 'Main hall' }),
      eventConsent: () => Promise.resolve(true),
      feeObligation: () => Promise.resolve(null),
      participantFeeClearance: () => Promise.resolve(null),
      guestIdentityPolicy: () => Promise.resolve(null),
    },
  } as AlumniEventDeps;
  const ctx = {
    tenantId: TENANT,
    actorUserId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL] } as never,
  };
  return { db, deps, ctx };
}

export const POLICY_BODY = {
  organization_id: SCHOOL,
  intent_id: 'a1111111-1111-4111-8111-111111111111',
  capacity: 50,
  window_start: '2026-06-01T00:00:00Z',
  window_end: '2026-09-01T00:00:00Z',
  waitlist_enabled: true,
  hold_minutes: 0,
};

export const LOCATION_BODY = {
  organization_id: SCHOOL,
  intent_id: 'a2222222-2222-4222-8222-222222222222',
  kind: 'SCHOOL_VENUE' as const,
  venue_ref: 'a3333333-3333-4333-8333-333333333333',
};

/** Policy, location and a draft event (version 1) that references both. */
export async function draftEvent(w: EventShapeWorld) {
  const policy = await createRegistrationPolicy(w.deps, w.ctx, POLICY_BODY);
  const location = await validateEventLocation(w.deps, w.ctx, LOCATION_BODY);
  const body = {
    organization_id: SCHOOL,
    intent_id: 'a4444444-4444-4444-8444-444444444444',
    title: 'Class of 2020 reunion',
    event_type: 'REUNION',
    local_start: '2026-09-12T10:00',
    local_end: '2026-09-12T14:00',
    location_ref_id: location.location_ref_id,
    policy_version_id: policy.policy_version_id,
  };
  const created = await createAlumniEvent(w.deps, w.ctx, body);
  return { policy, location, body, created };
}

export const PUBLISH_INTENT = 'a5555555-5555-4555-8555-555555555555';

/** A draft event published at version 1. */
export async function publishedEvent(w: EventShapeWorld) {
  const draft = await draftEvent(w);
  const published = await publishAlumniEventVersion(
    w.deps,
    w.ctx,
    draft.created.event_id,
    1,
    PUBLISH_INTENT,
  );
  return { ...draft, published };
}
