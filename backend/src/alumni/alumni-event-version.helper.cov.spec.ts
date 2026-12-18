import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-alumni-event-model-policy-helper';
import {
  createAlumniEvent,
  getAlumniEvent,
  listAlumniEvents,
  publishAlumniEventVersion,
  updateAlumniEvent,
} from './alumni-event-version.helper';
import { carryActiveReservations } from './alumni-reservation-transition.helper';

jest.mock('./alumni-reservation-transition.helper', () => ({
  carryActiveReservations: jest.fn(),
}));
jest.mock('../common/graph-alumni-event-model-policy-helper', () => {
  const actual = jest.requireActual(
    '../common/graph-alumni-event-model-policy-helper',
  );
  return { ...actual, publicationVerdict: jest.fn(actual.publicationVerdict) };
});

const ctx = {
  tenantId: 'tenant-test-1',
  actorUserId: 'user-test-1',
  scope: { tenantWide: false, organizationIds: ['org-test-1'] },
};

function deps(tx: object, fee: unknown = null) {
  return {
    prisma: { $transaction: (fn: (client: object) => unknown) => fn(tx) },
    audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
    ports: { feeObligation: jest.fn().mockResolvedValue(fee) },
  } as never;
}

const base = {
  organization_id: 'org-test-1',
  intent_id: 'idem-test-1',
  title: 'Tea',
  local_start: '2026-11-01T10:00',
};

describe('createAlumniEvent reference refusals', () => {
  const tx = {
    alumni_event_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    alumni_event_locations: { findFirst: jest.fn().mockResolvedValue(null) },
    alumni_event_registration_policies: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };

  it('refuses a provider session before any event row is written', async () => {
    await expect(
      createAlumniEvent(
        deps(tx),
        ctx as never,
        { ...base, provider_session_ref: 'sess-1' } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_PROVIDER_SESSION_DISABLED },
    });
  });

  it('refuses an unknown location, policy and fee obligation', async () => {
    await expect(
      createAlumniEvent(
        deps(tx),
        ctx as never,
        { ...base, location_ref_id: 'loc-1' } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_LOCATION_UNVALIDATED },
    });
    await expect(
      createAlumniEvent(
        deps(tx),
        ctx as never,
        { ...base, policy_version_id: 'pol-1' } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_POLICY_REQUIRED },
    });
    tx.alumni_event_registration_policies.findFirst.mockResolvedValueOnce({
      id: 'pol-1',
    });
    await expect(
      createAlumniEvent(
        deps(tx),
        ctx as never,
        {
          ...base,
          policy_version_id: 'pol-1',
          fee_obligation_ref: 'fee-1',
        } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_FEE_OBLIGATION_UNRESOLVED },
    });
  });
});

const FIXED = new Date('2026-11-01T00:00:00.000Z');
const eventRow = {
  id: 'evt-1',
  tenant_id: 'tenant-test-1',
  organization_id: 'org-test-1',
  model_state: 'DRAFT',
  current_version: 1,
  published_version: null,
};

function fullDeps(tx: Record<string, unknown>) {
  return {
    prisma: {
      $transaction: (fn: (client: object) => unknown) => fn(tx),
      ...tx,
    },
    audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
    ports: { feeObligation: jest.fn().mockResolvedValue({ currency: 'XXX' }) },
  } as never;
}

function txFor(over: Record<string, unknown> = {}) {
  return {
    alumni_events: {
      findFirst: jest.fn().mockResolvedValue(eventRow),
      create: jest.fn().mockResolvedValue(eventRow),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    alumni_event_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn(),
      create: jest
        .fn()
        .mockImplementation(async ({ data }: { data: object }) => ({
          id: 'ver-new',
          ...data,
        })),
      update: jest
        .fn()
        .mockImplementation(async ({ data }: { data: object }) => ({
          id: 'ver-1',
          ...data,
        })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_event_locations: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'loc-1', validated_at: FIXED }),
    },
    alumni_event_registration_policies: {
      findFirst: jest.fn().mockResolvedValue({ id: 'pol-1' }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    ...over,
  };
}

describe('createAlumniEvent success and replay', () => {
  it('rejects forbidden keys before any work', async () => {
    const tx = txFor();
    await expect(
      createAlumniEvent(
        fullDeps(tx),
        ctx as never,
        { ...base, capacity: 5 } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_FIELD_FORBIDDEN },
    });
    expect(tx.alumni_events.create).not.toHaveBeenCalled();
  });

  it('creates version 1 with all references resolved and audits it', async () => {
    const tx = txFor();
    const d = fullDeps(tx);
    const out = await createAlumniEvent(
      d,
      ctx as never,
      {
        ...base,
        location_ref_id: 'loc-1',
        policy_version_id: 'pol-1',
        fee_obligation_ref: 'fee-1',
        description: 'd',
      } as never,
    );
    expect(out.event_id).toBe('evt-1');
    expect(out.version).toMatchObject({
      version: 1,
      state: 'DRAFT',
      location_ref_id: 'loc-1',
      fee_obligation_ref: 'fee-1',
      description: 'd',
    });
    expect(tx.alumni_events.create.mock.calls[0][0].data.event_date).toEqual(
      new Date('2026-11-01T00:00:00.000Z'),
    );
    expect((d as any).audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni.event.created',
        resourceId: 'evt-1',
      }),
      expect.anything(),
    );
  });

  it('refuses when no school-local start is given', async () => {
    const tx = txFor();
    await expect(
      createAlumniEvent(
        fullDeps(tx),
        ctx as never,
        { ...base, local_start: undefined } as never,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_PUBLICATION_REFUSED },
    });
  });

  it('replays an identical prior intent and conflicts on a different one', async () => {
    const tx = txFor();
    let digest = '';
    await createAlumniEvent(fullDeps(tx), ctx as never, base as never);
    digest =
      tx.alumni_event_versions.create.mock.calls[0][0].data.request_digest;
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      event_id: 'evt-1',
      request_digest: digest,
    });
    tx.alumni_events.create.mockClear();
    const replay = await createAlumniEvent(
      fullDeps(tx),
      ctx as never,
      base as never,
    );
    expect(replay.event_id).toBe('evt-1');
    expect(tx.alumni_events.create).not.toHaveBeenCalled();
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      event_id: 'evt-1',
      request_digest: 'other',
    });
    await expect(
      createAlumniEvent(fullDeps(tx), ctx as never, base as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });
});

describe('updateAlumniEvent', () => {
  const upd = { intent_id: 'idem-test-2', expected_version: 1, title: 'New' };
  const current = {
    title: 'Old',
    event_type: 'REUNION',
    description: null,
    local_start: '2026-11-01T10:00',
    local_end: null,
    location_ref_id: null,
    policy_version_id: null,
    fee_obligation_ref: null,
  };

  it('appends a new version carrying unchanged fields forward', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirstOrThrow.mockResolvedValue(current);
    const d = fullDeps(tx);
    const out = await updateAlumniEvent(d, ctx as never, 'evt-1', upd as never);
    expect(out.current_version).toBe(2);
    expect(out.version).toMatchObject({
      version: 2,
      title: 'New',
      event_type: 'REUNION',
      local_start: '2026-11-01T10:00',
    });
    expect(tx.alumni_events.updateMany.mock.calls[0][0].data).toMatchObject({
      current_version: 2,
      event_name: 'New',
    });
  });

  it('refuses a stale expected version', async () => {
    const tx = txFor();
    await expect(
      updateAlumniEvent(fullDeps(tx), ctx as never, 'evt-1', {
        ...upd,
        expected_version: 5,
      } as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_VERSION_STALE },
    });
  });

  it('refuses when the optimistic update moves no row', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirstOrThrow.mockResolvedValue(current);
    tx.alumni_events.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      updateAlumniEvent(fullDeps(tx), ctx as never, 'evt-1', upd as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_VERSION_STALE },
    });
    expect(tx.alumni_event_versions.create).not.toHaveBeenCalled();
  });

  it('replays an identical intent and conflicts when the digest differs', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirstOrThrow.mockResolvedValue(current);
    await updateAlumniEvent(fullDeps(tx), ctx as never, 'evt-1', upd as never);
    const digest =
      tx.alumni_event_versions.create.mock.calls[0][0].data.request_digest;
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      id: 'ver-9',
      request_digest: digest,
    });
    const replay = await updateAlumniEvent(
      fullDeps(tx),
      ctx as never,
      'evt-1',
      upd as never,
    );
    expect(replay.version).toMatchObject({ id: 'ver-9' });
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      id: 'ver-9',
      request_digest: 'x',
    });
    await expect(
      updateAlumniEvent(fullDeps(tx), ctx as never, 'evt-1', upd as never),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('rejects forbidden keys', async () => {
    await expect(
      updateAlumniEvent(fullDeps(txFor()), ctx as never, 'evt-1', {
        ...upd,
        capacity: 1,
      } as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_FIELD_FORBIDDEN },
    });
  });
});

describe('publishAlumniEventVersion', () => {
  const ver = {
    id: 'ver-1',
    version: 1,
    local_start: '2026-11-01T10:00',
    local_end: null,
    timezone: 'Africa/Nairobi',
    location_ref_id: 'loc-1',
    policy_version_id: 'pol-1',
    provider_session_ref: null,
    publish_intent_id: null,
  };
  const okVerdict = {
    ok: true as const,
    startUtc: FIXED,
    endUtc: FIXED,
    timezoneCalendarVersion: '2026a',
  };

  beforeEach(() => {
    (carryActiveReservations as jest.Mock).mockResolvedValue(3);
    (policy.publicationVerdict as jest.Mock).mockClear();
  });

  it('refuses an unknown version', async () => {
    const tx = txFor();
    await expect(
      publishAlumniEventVersion(
        fullDeps(tx),
        ctx as never,
        'evt-1',
        1,
        'idem-test-3',
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_NOT_FOUND },
    });
  });

  it('refuses a version that is not current', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      ...ver,
      version: 2,
    });
    await expect(
      publishAlumniEventVersion(
        fullDeps(tx),
        ctx as never,
        'evt-1',
        2,
        'idem-test-3',
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_VERSION_STALE },
    });
  });

  it('refuses a version already published under another intent', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      ...ver,
      publish_intent_id: 'idem-other',
    });
    await expect(
      publishAlumniEventVersion(
        fullDeps(tx),
        ctx as never,
        'evt-1',
        1,
        'idem-test-3',
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('replays the same intent and conflicts on a differing digest', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      ...ver,
      publish_intent_id: 'idem-test-3',
      publish_digest: 'x',
    });
    await expect(
      publishAlumniEventVersion(
        fullDeps(tx),
        ctx as never,
        'evt-1',
        1,
        'idem-test-3',
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    // first publish to learn the digest
    tx.alumni_event_versions.findFirst.mockResolvedValue(ver);
    (policy.publicationVerdict as jest.Mock).mockReturnValueOnce(okVerdict);
    await publishAlumniEventVersion(
      fullDeps(tx),
      ctx as never,
      'evt-1',
      1,
      'idem-test-3',
    );
    const digest =
      tx.alumni_event_versions.update.mock.calls[0][0].data.publish_digest;
    // The publishing write is itself tenant- and school-scoped, not keyed by
    // the version id alone.
    expect(tx.alumni_event_versions.update.mock.calls[0][0].where).toEqual({
      id: 'ver-1',
      tenant_id: 'tenant-test-1',
      organization_id: 'org-test-1',
    });
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      ...ver,
      publish_intent_id: 'idem-test-3',
      publish_digest: digest,
    });
    const out = await publishAlumniEventVersion(
      fullDeps(tx),
      ctx as never,
      'evt-1',
      1,
      'idem-test-3',
    );
    expect(out.version).toMatchObject({ publish_digest: digest });
  });

  it('names every missing contract and audits the refusal', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirst.mockResolvedValue({
      ...ver,
      location_ref_id: null,
      policy_version_id: null,
    });
    const d = fullDeps(tx);
    await expect(
      publishAlumniEventVersion(d, ctx as never, 'evt-1', 1, 'idem-test-3'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_PUBLICATION_REFUSED },
    });
    expect((d as any).audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: expect.stringContaining(
          'location_contract+policy_contract',
        ),
      }),
      { failClosed: true },
    );
  });

  it('publishes: supersedes prior published, carries reservations, audits', async () => {
    const tx = txFor();
    tx.alumni_event_versions.findFirst.mockResolvedValue(ver);
    (policy.publicationVerdict as jest.Mock).mockReturnValueOnce(okVerdict);
    const d = fullDeps(tx);
    const out = await publishAlumniEventVersion(
      d,
      ctx as never,
      'evt-1',
      1,
      'idem-test-3',
    );
    expect(tx.alumni_event_locations.findFirst).toHaveBeenCalled();
    expect(tx.alumni_event_versions.updateMany.mock.calls[0][0].data).toEqual({
      state: 'SUPERSEDED',
    });
    expect(out.state).toBe('PUBLISHED');
    expect(out.published_version).toBe(1);
    expect(out.version).toMatchObject({
      state: 'PUBLISHED',
      publish_intent_id: 'idem-test-3',
    });
    expect(carryActiveReservations).toHaveBeenCalledWith(
      d,
      tx,
      ctx,
      expect.objectContaining({ toVersion: 1, timezone: 'Africa/Nairobi' }),
    );
    expect((d as any).audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: { version: 1, carried_reservations: 3 },
      }),
      expect.anything(),
    );
  });
});

describe('listAlumniEvents / getAlumniEvent', () => {
  it('pages with a cursor, date window and clamps the limit', async () => {
    const tx = txFor();
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    tx.alumni_events.findMany.mockResolvedValue(rows);
    const out = await listAlumniEvents(
      fullDeps(tx),
      ctx as never,
      {
        limit: 2,
        cursor: 'z',
        from_local_date: '2026-01-01',
        to_local_date: '2026-12-31',
      } as never,
    );
    expect(out).toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      next_cursor: 'b',
    });
    const arg = tx.alumni_events.findMany.mock.calls[0][0];
    expect(arg.take).toBe(3);
    expect(arg.where.id).toEqual({ gt: 'z' });
    expect(arg.where.event_date).toEqual({
      gte: new Date('2026-01-01T00:00:00.000Z'),
      lte: new Date('2026-12-31T00:00:00.000Z'),
    });
  });

  it('defaults limit to 25, caps at 100 and omits empty filters', async () => {
    const tx = txFor();
    await listAlumniEvents(fullDeps(tx), ctx as never, {} as never);
    expect(tx.alumni_events.findMany.mock.calls[0][0].take).toBe(26);
    expect(tx.alumni_events.findMany.mock.calls[0][0].where).not.toHaveProperty(
      'event_date',
    );
    const out = await listAlumniEvents(
      fullDeps(tx),
      ctx as never,
      { limit: 500 } as never,
    );
    expect(tx.alumni_events.findMany.mock.calls[1][0].take).toBe(101);
    expect(out.next_cursor).toBeNull();
  });

  it('gets the current version of a scoped event (version 0 when unset)', async () => {
    const tx = txFor();
    tx.alumni_events.findFirst.mockResolvedValue({
      ...eventRow,
      current_version: null,
    });
    tx.alumni_event_versions.findFirst.mockResolvedValue({ id: 'v0' });
    const out = await getAlumniEvent(fullDeps(tx), ctx as never, 'evt-1');
    expect(
      tx.alumni_event_versions.findFirst.mock.calls[0][0].where.version,
    ).toBe(0);
    expect(out.version).toEqual({ id: 'v0' });
  });
});
