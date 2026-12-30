import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { dispatchEventInvitations } from './alumni-event-invitation-dispatch.helper';
import {
  MAX_DERIVED_AUDIENCE,
  publishEventVersion,
  rejectClientAudienceQuery,
} from './alumni-event-publication.helper';

/**
 * FR-008 (BP-BLUEPRINT-0712-001, AC BP-BLUEPRINT-0712-AC-001): publish one
 * exact event version to the server-derived audience, window and capacity;
 * unadmitted provider / stale authority / underivable audience create no
 * publication, invitation or settlement; consent withdrawal denies queued
 * invitations without changing the publication.
 */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RULE = '44444444-4444-4444-8444-444444444444';
const EVENT_VERSION_ID = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-12T09:00:00Z');

const actor = (...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId: 'creator-1',
  capabilities: new Set(caps),
});

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function makePorts(overrides: Partial<AlumniEventOpsPorts> = {}) {
  const withdrawn = new Set<string>();
  const ports: AlumniEventOpsPorts = {
    eventVersion: jest.fn(async () => ({
      id: EVENT_VERSION_ID,
      version: 3,
      state: 'APPROVED',
      audienceRuleVersionId: RULE,
      windowStart: new Date('2026-12-01T00:00:00Z'),
      windowEnd: new Date('2026-12-02T00:00:00Z'),
      capacity: 50,
      providerSessionRef: null,
    })),
    deriveAudience: jest.fn(async () => ['r-1', 'r-2', 'r-2']),
    providerAdmitted: jest.fn(() => false),
    communicationConsent: jest.fn(async (_t, _o, id: string) =>
      withdrawn.has(id) ? null : { receiptId: `rc-${id}` },
    ),
    mediaConsentCurrent: jest.fn(async () => false),
    thanksPurposeApproval: jest.fn(async () => null),
    deliver: jest.fn(async () => 'SENT' as const),
    ...overrides,
  };
  return { ports, withdraw: (id: string) => withdrawn.add(id) };
}

function makeDeps() {
  const publications: Array<Record<string, unknown>> = [];
  const invitations: Array<Record<string, unknown>> = [];
  const keys: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === 'object' && 'gte' in v)
        return (row[k] as number) >= (v as { gte: number }).gte;
      if (v && typeof v === 'object' && 'lt' in v)
        return (row[k] as number) < (v as { lt: number }).lt;
      return row[k] === v;
    });
  const client = {
    alumni_event_publications: {
      findFirst: jest.fn(
        async ({ where }) =>
          publications.find((p) => matches(p, where)) ?? null,
      ),
      create: jest.fn(async ({ data }) => {
        const row = { id: `pub-${publications.length + 1}`, ...data };
        publications.push(row);
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        const hit = publications.filter((p) => matches(p, where));
        hit.forEach((p) => Object.assign(p, data));
        return { count: hit.length };
      }),
      update: jest.fn(),
    },
    alumni_event_invitations: {
      createMany: jest.fn(async ({ data }) => {
        data.forEach((d: Record<string, unknown>, i: number) =>
          invitations.push({
            id: `inv-${invitations.length + i + 1}`,
            created_at: NOW,
            ...d,
          }),
        );
        return { count: data.length };
      }),
      findMany: jest.fn(async ({ where, take }) =>
        invitations.filter((r) => matches(r, where)).slice(0, take),
      ),
      updateMany: jest.fn(async ({ where, data }) => {
        const hit = invitations.filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
      count: jest.fn(
        async ({ where }) =>
          invitations.filter((r) => matches(r, where)).length,
      ),
    },
    idempotency_keys: {
      findFirst: jest.fn(
        async ({ where }) => keys.find((k) => k.key === where.key) ?? null,
      ),
      create: jest.fn(async ({ data }) => keys.push(data)),
      deleteMany: jest.fn(async () => ({ count: 0 })),
    },
  };
  const prisma = {
    ...client,
    $transaction: jest.fn(async (fn: (tx: typeof client) => unknown) =>
      fn(client),
    ),
  };
  const audit = {
    logAwait: jest.fn(
      async (entry: Record<string, unknown>) => void audits.push(entry),
    ),
  };
  return {
    deps: { prisma, audit } as never,
    prisma,
    audit,
    publications,
    invitations,
    audits,
  };
}

const publish = (
  deps: never,
  ports: AlumniEventOpsPorts,
  caps: AlumniOecCapability[],
  version = 3,
  intent = 'intent-publish-1',
) =>
  publishEventVersion(
    deps,
    ports,
    actor(...caps),
    EVENT,
    version,
    { intent_id: intent },
    NOW,
  );

describe('FR-008 publish an exact event version to the server-derived audience', () => {
  it('refuses missing or stale authority before any domain read and writes nothing', async () => {
    const { deps, prisma, audits } = makeDeps();
    const { ports } = makePorts();
    expect(await codeOf(publish(deps, ports, []))).toBe(
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    );
    expect(prisma.alumni_event_publications.findFirst).not.toHaveBeenCalled();
    expect(ports.eventVersion).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({
      resourceType: 'alumni_oec_refusal:event.publish',
    });
  });

  it('publishes the exact version with derived window, capacity and deduplicated recipients in one transaction', async () => {
    const { deps, prisma, publications, invitations, audits } = makeDeps();
    const { ports } = makePorts();
    const res = await publish(deps, ports, ['alumni.event.publish']);
    expect(res).toEqual({
      publication_id: 'pub-1',
      event_id: EVENT,
      event_version: 3,
      state: 'PUBLISHED',
      audience_size: 2,
      capacity: 50,
      window_start: '2026-12-01T00:00:00.000Z',
      window_end: '2026-12-02T00:00:00.000Z',
      published_at: NOW.toISOString(),
    });
    expect(publications[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      event_version_id: EVENT_VERSION_ID,
      audience_rule_version_id: RULE,
    });
    expect(invitations.map((i) => i.recipient_profile_id)).toEqual([
      'r-1',
      'r-2',
    ]);
    expect(
      invitations.every(
        (i) =>
          i.tenant_id === T &&
          i.organization_id === ORG &&
          i.state === 'QUEUED',
      ),
    ).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audits.at(-1)).toMatchObject({
      resourceType: 'alumni.event.publication',
      resourceId: 'pub-1',
    });
    // Minimum projection: no recipient identifier, no fee or settlement field.
    expect(JSON.stringify(res)).not.toMatch(/r-1|fee|settle|amount/);
  });

  it.each([
    [
      'unadmitted provider',
      {
        eventVersion: jest.fn(async () => ({
          id: EVENT_VERSION_ID,
          version: 3,
          state: 'APPROVED',
          audienceRuleVersionId: RULE,
          windowStart: new Date('2026-12-01'),
          windowEnd: new Date('2026-12-02'),
          capacity: 5,
          providerSessionRef: 'sess-1',
        })),
      },
      ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    ],
    [
      'stale version',
      {
        eventVersion: jest.fn(async () => ({
          id: EVENT_VERSION_ID,
          version: 4,
          state: 'APPROVED',
          audienceRuleVersionId: RULE,
          windowStart: new Date('2026-12-01'),
          windowEnd: new Date('2026-12-02'),
          capacity: 5,
          providerSessionRef: null,
        })),
      },
      ErrorCode.ALUMNI_VERSION_STALE,
    ],
    [
      'underivable audience',
      { deriveAudience: jest.fn(async () => null) },
      ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    ],
    [
      'unknown version',
      { eventVersion: jest.fn(async () => null) },
      ErrorCode.RESOURCE_NOT_FOUND,
    ],
  ])(
    '%s creates no publication, invitation or settlement',
    async (_name, overrides, code) => {
      const { deps, prisma } = makeDeps();
      const { ports } = makePorts(overrides as Partial<AlumniEventOpsPorts>);
      expect(await codeOf(publish(deps, ports, ['alumni.event.publish']))).toBe(
        code,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.alumni_event_publications.create).not.toHaveBeenCalled();
      expect(prisma.alumni_event_invitations.createMany).not.toHaveBeenCalled();
    },
  );

  it('replays the same intent and refuses the same intent with a different request', async () => {
    const { deps, prisma } = makeDeps();
    const { ports } = makePorts();
    const first = await publish(deps, ports, ['alumni.event.publish']);
    expect(await publish(deps, ports, ['alumni.event.publish'])).toEqual(first);
    expect(prisma.alumni_event_publications.create).toHaveBeenCalledTimes(1);
    expect(
      await codeOf(publish(deps, ports, ['alumni.event.publish'], 4)),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('refuses re-publishing an already published version under a new intent', async () => {
    const { deps } = makeDeps();
    const { ports } = makePorts();
    await publish(deps, ports, ['alumni.event.publish']);
    expect(
      await codeOf(
        publish(deps, ports, ['alumni.event.publish'], 3, 'intent-publish-2'),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });

  it('denies a queued invitation after consent withdrawal without changing the publication', async () => {
    const { deps, prisma, publications, invitations, audits } = makeDeps();
    const { ports, withdraw } = makePorts();
    const pub = await publish(deps, ports, ['alumni.event.publish']);
    const before = { ...publications[0] };
    withdraw('r-2');
    const res = await dispatchEventInvitations(
      deps,
      ports,
      actor('alumni.event.publish'),
      EVENT,
      { intent_id: 'intent-dispatch-1', publication_id: pub.publication_id },
      NOW,
    );
    expect(res).toMatchObject({
      dispatched: 1,
      denied: 1,
      queued: 0,
      denial_code: ErrorCode.ALUMNI_CONSENT_MISSING,
    });
    expect(
      invitations.find((i) => i.recipient_profile_id === 'r-2')?.state,
    ).toBe('DENIED');
    expect(publications[0]).toEqual(before);
    expect(prisma.alumni_event_publications.update).not.toHaveBeenCalled();
    expect(
      audits.some(
        (a) =>
          (a.changes as { signal?: string })?.signal ===
          'alumni_invitation_denied',
      ),
    ).toBe(true);
    expect(ports.deliver).toHaveBeenCalledTimes(1);
  });

  it('refuses any client audience query key with 400', () => {
    expect(() =>
      rejectClientAudienceQuery({ audience: 'ALL_ALUMNI' }),
    ).toThrow();
    expect(() => rejectClientAudienceQuery({})).not.toThrow();
  });
});

describe('publish refusals and the concurrent-duplicate race', () => {
  const version = (over: Record<string, unknown> = {}) =>
    jest.fn(async () => ({
      id: EVENT_VERSION_ID,
      version: 3,
      state: 'APPROVED',
      audienceRuleVersionId: RULE,
      windowStart: new Date('2026-12-01T00:00:00Z'),
      windowEnd: new Date('2026-12-02T00:00:00Z'),
      capacity: 50,
      providerSessionRef: null,
      ...over,
    }));

  it('refuses a version without an id as an invalid publication and writes nothing', async () => {
    const { deps, prisma } = makeDeps();
    const { ports } = makePorts({ eventVersion: version({ id: '' }) as never });
    expect(await codeOf(publish(deps, ports, ['alumni.event.publish']))).toBe(
      ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    );
    expect(prisma.alumni_event_publications.create).not.toHaveBeenCalled();
  });

  it('refuses a derived audience above the cap', async () => {
    const { deps, prisma } = makeDeps();
    const big = Array.from(
      { length: MAX_DERIVED_AUDIENCE + 1 },
      (_, i) => `r-${i}`,
    );
    const { ports } = makePorts({ deriveAudience: jest.fn(async () => big) });
    expect(await codeOf(publish(deps, ports, ['alumni.event.publish']))).toBe(
      ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rethrows a transaction failure that is not a unique violation', async () => {
    const { deps, prisma } = makeDeps();
    const { ports } = makePorts();
    prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
    await expect(
      publish(deps, ports, ['alumni.event.publish']),
    ).rejects.toThrow('db down');
  });

  it('on a unique violation with no committed twin the version is stale', async () => {
    const { deps, prisma } = makeDeps();
    const { ports } = makePorts();
    prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    expect(await codeOf(publish(deps, ports, ['alumni.event.publish']))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
  });

  it('on a unique violation replays the twin committed by the same intent', async () => {
    const { deps, prisma } = makeDeps();
    const { ports } = makePorts();
    const first = await publish(deps, ports, ['alumni.event.publish']);
    const original =
      prisma.alumni_event_publications.findFirst.getMockImplementation() as (
        a: unknown,
      ) => Promise<unknown>;
    let calls = 0;
    prisma.alumni_event_publications.findFirst.mockImplementation(
      async (a: unknown) => (++calls <= 2 ? null : original(a)),
    );
    prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
    expect(await publish(deps, ports, ['alumni.event.publish'])).toEqual(first);
  });
});
