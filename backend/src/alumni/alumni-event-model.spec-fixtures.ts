import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  UNCONFIGURED_ALUMNI_EVENT_PORTS,
  type AlumniEventContext,
  type AlumniEventDeps,
  type AlumniEventPorts,
} from './alumni-event-model.helper';

/** Test-only fakes for the feature 46 helpers (no database). */

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ORG = '22222222-2222-4222-8222-222222222222';
export const OTHER_ORG = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const EVENT = '55555555-5555-4555-8555-555555555555';
export const ALUMNUS = '66666666-6666-4666-8666-666666666666';
export const RESERVATION = '77777777-7777-4777-8777-777777777777';
export const INTENT = '88888888-8888-4888-8888-888888888888';
export const INTENT_2 = '99999999-9999-4999-8999-999999999999';
export const POLICY = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const LOCATION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const GUEST = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const MODELS = [
  'alumni',
  'tenants',
  'alumni_events',
  'alumni_event_versions',
  'alumni_event_locations',
  'alumni_event_registration_policies',
  'alumni_event_reservations',
  'alumni_event_reservation_transitions',
  'alumni_event_guests',
  'alumni_event_check_ins',
  'alumni_event_attendance_decisions',
  'alumni_event_accommodations',
  'alumni_event_accommodation_bases',
] as const;

type Delegate = Record<
  | 'findFirst'
  | 'findFirstOrThrow'
  | 'findMany'
  | 'findUnique'
  | 'create'
  | 'createMany'
  | 'update'
  | 'updateMany'
  | 'count',
  jest.Mock
>;

export type FakeDb = Record<(typeof MODELS)[number], Delegate> & {
  $transaction: jest.Mock;
};

export function fakeDb(): FakeDb {
  const db = {} as FakeDb;
  for (const model of MODELS) {
    db[model] = {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: `${model}-new`,
          receipt_id: 'receipt-new',
          ...data,
        }),
      ),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: `${model}-updated`,
          ...data,
        }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    };
  }
  db.$transaction = jest.fn((work: (tx: FakeDb) => unknown) =>
    Promise.resolve(work(db)),
  );
  return db;
}

export function fakeDeps(
  db: FakeDb = fakeDb(),
  ports: Partial<AlumniEventPorts> = {},
  grants: string[] = [ORG],
  now = new Date('2026-12-01T09:00:00.000Z'),
): AlumniEventDeps & { db: FakeDb; logAwait: jest.Mock } {
  const logAwait = jest.fn().mockResolvedValue(undefined);
  return {
    db,
    logAwait,
    prisma: db as unknown as PrismaService,
    audit: { logAwait } as unknown as AuditService,
    ports: { ...UNCONFIGURED_ALUMNI_EVENT_PORTS, ...ports },
    grants: { schoolsHolding: jest.fn().mockResolvedValue(grants) },
    now: () => now,
  };
}

export const CTX: AlumniEventContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

export function publishedEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: EVENT,
    tenant_id: TENANT,
    organization_id: ORG,
    model_state: 'PUBLISHED',
    current_version: 1,
    published_version: 1,
    ...overrides,
  };
}

export function publishedVersion(overrides: Record<string, unknown> = {}) {
  return {
    id: 'version-1',
    tenant_id: TENANT,
    organization_id: ORG,
    event_id: EVENT,
    version: 1,
    title: 'Reunion',
    event_type: 'reunion',
    description: null,
    local_start: '2026-12-12T18:00',
    local_end: '2026-12-12T21:00',
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'gregory@iana-tzdata-2025b/Africa/Nairobi',
    start_utc: new Date('2026-12-12T15:00:00.000Z'),
    end_utc: new Date('2026-12-12T18:00:00.000Z'),
    location_ref_id: LOCATION,
    policy_version_id: POLICY,
    fee_obligation_ref: null,
    provider_session_ref: null,
    state: 'PUBLISHED',
    ...overrides,
  };
}

export function openPolicy(overrides: Record<string, unknown> = {}) {
  return {
    id: POLICY,
    organization_id: ORG,
    capacity: 1,
    window_start: new Date('2026-11-01T00:00:00.000Z'),
    window_end: new Date('2026-12-10T00:00:00.000Z'),
    waitlist_enabled: false,
    hold_minutes: 0,
    ...overrides,
  };
}

/** Wire a published event, its version, the policy and an eligible alumnus. */
export function arrangeReservable(
  deps: ReturnType<typeof fakeDeps>,
  policy = openPolicy(),
) {
  deps.db.alumni_events.findFirst.mockResolvedValue(publishedEvent());
  deps.db.alumni_event_versions.findFirst.mockResolvedValue(publishedVersion());
  deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue(
    policy,
  );
  deps.db.alumni.findFirst.mockResolvedValue({
    id: ALUMNUS,
    graduation_year: 2015,
    students: { organization_id: ORG },
  });
}

export async function rejection(
  promise: Promise<unknown>,
): Promise<{ status?: number; code?: string; body: Record<string, unknown> }> {
  try {
    await promise;
  } catch (error) {
    const err = error as {
      getStatus?: () => number;
      getResponse?: () => unknown;
    };
    const body = (err.getResponse?.() ?? {}) as Record<string, unknown>;
    return {
      status: err.getStatus?.(),
      code: body.code as string | undefined,
      body,
    };
  }
  throw new Error('expected a rejection');
}
