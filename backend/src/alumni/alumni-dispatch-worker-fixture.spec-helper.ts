import {
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';
import {
  ADMITTED_PORTS,
  quietReceipt,
} from './governed-policies/governed-policy.spec-helper';

/** Shared fixture for the feature-47 durable dispatch row tests (written, not run). */
export const T = '00000000-0000-4000-8000-000000000001';
export const ORG = '00000000-0000-4000-8000-0000000000a1';
export const APPROVER = '00000000-0000-4000-8000-0000000000b2';
export const ALUM = '00000000-0000-4000-8000-0000000000c1';
export const NEWSLETTER = '00000000-0000-4000-8000-0000000000e1';
export const NOW = new Date('2026-11-10T12:00:00Z');

const MODELS = [
  'alumni_newsletter_dispatches',
  'alumni_dispatch_scope_leases',
  'alumni_newsletters',
  'alumni_purpose_consents',
  'alumni_governed_policy_receipts',
  'alumni_cost_owner_approvals',
  'alumni_event_registrations',
  'alumni',
] as const;

function model() {
  return {
    groupBy: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    createMany: jest.fn(({ data }: { data: unknown[] }) =>
      Promise.resolve({
        count: data.length,
      }),
    ),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    count: jest.fn().mockResolvedValue(0),
  };
}

export function newsletterRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'd1',
    tenant_id: T,
    organization_id: ORG,
    alumni_id: ALUM,
    consent_id: 'c1',
    newsletter_id: NEWSLETTER,
    purpose: 'NEWSLETTER',
    channel: 'EMAIL',
    urgent: false,
    emergency_authorized_by: null,
    status: 'QUEUED',
    enqueued_at: new Date('2026-11-10T09:00:00Z'),
    ...overrides,
  };
}

export function activeConsent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    alumni_id: ALUM,
    purpose: 'NEWSLETTER',
    channel: 'EMAIL',
    max_per_period: 1,
    period: 'MONTH',
    withdrawn_at: null,
    ...overrides,
  };
}

/**
 * One queued scope whose rows are read twice (principal derivation, then the
 * batch) and then the queue is empty, so a run performs exactly one batch.
 */
export function setup(
  rows: unknown[],
  portOverrides: Partial<AlumniJobsCommunityPorts> = {},
) {
  const models = {} as Record<
    (typeof MODELS)[number],
    ReturnType<typeof model>
  >;
  for (const m of MODELS) models[m] = model();
  models.alumni_newsletter_dispatches.groupBy.mockResolvedValue(
    rows.length
      ? [{ tenant_id: T, organization_id: ORG, _min: { enqueued_at: NOW } }]
      : [],
  );
  models.alumni_newsletter_dispatches.findMany
    .mockResolvedValueOnce(rows)
    .mockResolvedValueOnce(rows)
    .mockResolvedValue([]);
  models.alumni_newsletters.findMany.mockResolvedValue([
    { id: NEWSLETTER, approved_by_user_id: APPROVER },
  ]);
  models.alumni_newsletters.findFirst.mockResolvedValue({ status: 'APPROVED' });
  models.alumni_purpose_consents.findFirst.mockResolvedValue(activeConsent());
  // Never-quiet policy (start == end) in the school zone.
  models.alumni_governed_policy_receipts.findFirst.mockResolvedValue(
    quietReceipt(0, 0),
  );
  const prisma = {
    ...models,
    $transaction: jest.fn((cb: (tx: unknown) => unknown): Promise<unknown> =>
      Promise.resolve(cb(models)),
    ),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const deliver = jest.fn(() => Promise.resolve('SENT' as const));
  const providerApproved = jest.fn(() => Promise.resolve(true));
  const ports: AlumniJobsCommunityPorts = {
    ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    flagEnabled: () => Promise.resolve(true),
    providerApproved,
    deliver,
    ...portOverrides,
  };
  const worker = new AlumniDispatchWorker(
    prisma as never,
    audit as never,
    ports,
    ADMITTED_PORTS,
  );
  const run = () => worker.run({}, () => NOW);
  return { prisma, models, audit, deliver, providerApproved, worker, run };
}

/** Every scoped dispatch/lease query must carry both tenant and leaf predicates. */
export function expectScoped(mockFn: jest.Mock): void {
  for (const [arg] of mockFn.mock.calls as Array<
    [{ where?: Record<string, unknown> }]
  >) {
    expect(arg?.where).toBeDefined();
    expect(arg.where).toEqual(
      expect.objectContaining({ tenant_id: T, organization_id: ORG }),
    );
  }
}
