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
 * Feature 48 proof: BP-BLUEPRINT-0712-001 FR-008 through the real publication
 * and invitation-dispatch helpers; only Prisma, audit and the cross-feature
 * ports are doubled.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RULE = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-11-12T09:00:00Z');
const actor = (...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId: 'creator-1',
  capabilities: new Set(caps),
});
const PUBLISHER = actor('alumni.event.publish');
const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

const versionFacts = (version: number, over: Record<string, unknown> = {}) => ({
  id: `ev-v${version}`,
  version,
  state: 'APPROVED',
  audienceRuleVersionId: RULE,
  windowStart: new Date('2026-12-01T00:00:00Z'),
  windowEnd: new Date('2026-12-02T00:00:00Z'),
  capacity: 50,
  providerSessionRef: null,
  ...over,
});

function makePorts(over: Partial<AlumniEventOpsPorts> = {}) {
  const withdrawn = new Set<string>();
  const ports: AlumniEventOpsPorts = {
    eventVersion: jest.fn(
      async (_t: string, _o: string, _e: string, v: number) => versionFacts(v),
    ),
    deriveAudience: jest.fn(async () => ['r-1', 'r-2', 'r-3']),
    providerAdmitted: jest.fn(() => true),
    communicationConsent: jest.fn(async (_t: string, _o: string, id: string) =>
      withdrawn.has(id) ? null : { receiptId: `rc-${id}` },
    ),
    mediaConsentCurrent: jest.fn(async () => false),
    thanksPurposeApproval: jest.fn(async () => null),
    deliver: jest.fn(async () => 'SENT' as const),
    ...over,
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
        async ({ where }: { where: Record<string, unknown> }) =>
          publications.find((p) => matches(p, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `pub-${publications.length + 1}`, ...data };
        publications.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = publications.filter((p) => matches(p, where));
          hit.forEach((p) => Object.assign(p, data));
          return { count: hit.length };
        },
      ),
    },
    alumni_event_invitations: {
      createMany: jest.fn(
        async ({ data }: { data: Array<Record<string, unknown>> }) => {
          data.forEach((d) =>
            invitations.push({ id: `inv-${invitations.length + 1}`, ...d }),
          );
          return { count: data.length };
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          take,
        }: {
          where: Record<string, unknown>;
          take: number;
        }) => invitations.filter((r) => matches(r, where)).slice(0, take),
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = invitations.filter((r) => matches(r, where));
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
      ),
      count: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          invitations.filter((r) => matches(r, where)).length,
      ),
    },
    idempotency_keys: {
      findFirst: jest.fn(
        async ({ where }: { where: { key: string } }) =>
          keys.find((k) => k.key === where.key) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) =>
        keys.push(data),
      ),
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
    publications,
    invitations,
    audits,
  };
}
const publish = (
  deps: never,
  ports: AlumniEventOpsPorts,
  v = 3,
  intent = 'intent-pub-1',
  who = PUBLISHER,
) =>
  publishEventVersion(deps, ports, who, EVENT, v, { intent_id: intent }, NOW);

describe('BP-BLUEPRINT-0712-001 FR-008 event publication and invitations', () => {
  it('BP-BLUEPRINT-0712-001 FR-008: the exact version, window and capacity come from the event model and the audience from the server, in the actor tenant and school', async () => {
    const { deps, publications, invitations } = makeDeps();
    const { ports } = makePorts();
    const res = await publish(deps, ports);
    expect(ports.eventVersion).toHaveBeenCalledWith(T, ORG, EVENT, 3);
    expect(ports.deriveAudience).toHaveBeenCalledWith(T, ORG, RULE);
    expect(res).toMatchObject({
      event_version: 3,
      audience_size: 3,
      capacity: 50,
      window_start: '2026-12-01T00:00:00.000Z',
      window_end: '2026-12-02T00:00:00.000Z',
      state: 'PUBLISHED',
    });
    expect(publications[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      event_version_id: 'ev-v3',
      published_by: 'creator-1',
    });
    expect(invitations.map((i) => i.recipient_profile_id)).toEqual([
      'r-1',
      'r-2',
      'r-3',
    ]);
    // the operator projection carries no recipient, fee or settlement fact, and publication creates none
    expect(JSON.stringify(res)).not.toMatch(/r-1|r-2|fee|waiver|settle|amount/);
    expect(Object.keys(publications[0]).join()).not.toMatch(
      /fee|waiver|settle|amount|recipient/,
    );
  });

  it('BP-BLUEPRINT-0712-001 FR-008: an all-alumni filter, a stale authority, an unadmitted provider and an oversized audience each create no publication, invitation or settlement', async () => {
    expect(() => rejectClientAudienceQuery({ audience: 'ALL_ALUMNI' })).toThrow(
      /derived by the server/,
    );
    const cases: Array<
      [string, Partial<AlumniEventOpsPorts>, AlumniOecCapability[], ErrorCode]
    > = [
      ['stale authority', {}, [], ErrorCode.ALUMNI_CAPABILITY_MISSING],
      [
        'other capability',
        {},
        ['alumni.event.operate'],
        ErrorCode.ALUMNI_CAPABILITY_MISSING,
      ],
      [
        'unadmitted provider',
        {
          eventVersion: jest.fn(async (_t, _o, _e, v) =>
            versionFacts(v, { providerSessionRef: 'sess-1' }),
          ),
          providerAdmitted: jest.fn(() => false),
        },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
      ],
      [
        'stale version',
        { eventVersion: jest.fn(async () => versionFacts(4)) },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        'no audience rule',
        {
          eventVersion: jest.fn(async (_t, _o, _e, v) =>
            versionFacts(v, { audienceRuleVersionId: null }),
          ),
        },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
      ],
      [
        'inverted window',
        {
          eventVersion: jest.fn(async (_t, _o, _e, v) =>
            versionFacts(v, { windowEnd: new Date('2026-11-30T00:00:00Z') }),
          ),
        },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
      ],
      [
        'zero capacity',
        {
          eventVersion: jest.fn(async (_t, _o, _e, v) =>
            versionFacts(v, { capacity: 0 }),
          ),
        },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
      ],
      [
        'oversized audience',
        {
          deriveAudience: jest.fn(async () =>
            Array.from(
              { length: MAX_DERIVED_AUDIENCE + 1 },
              (_, i) => `r-${i}`,
            ),
          ),
        },
        ['alumni.event.publish'],
        ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
      ],
    ];
    for (const [name, over, caps, code] of cases) {
      const w = makeDeps();
      expect({
        name,
        code: await codeOf(
          publish(
            w.deps,
            makePorts(over).ports,
            3,
            'intent-pub-2',
            actor(...caps),
          ),
        ),
      }).toEqual({ name, code });
      expect(w.publications).toHaveLength(0);
      expect(w.invitations).toHaveLength(0);
      expect(w.prisma.idempotency_keys.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0712-001 FR-008: withdrawing one recipient consent denies only that queued invitation at dispatch and leaves the publication and fee facts unchanged', async () => {
    const { deps, publications, invitations, audits, prisma } = makeDeps();
    const { ports, withdraw } = makePorts();
    const pub = await publish(deps, ports);
    const before = JSON.stringify(publications[0]);
    withdraw('r-2');
    const res = await dispatchEventInvitations(
      deps,
      ports,
      PUBLISHER,
      EVENT,
      { intent_id: 'intent-dsp-1', publication_id: pub.publication_id },
      NOW,
    );
    expect(res).toMatchObject({
      dispatched: 2,
      denied: 1,
      queued: 0,
      failed: 0,
      denial_code: ErrorCode.ALUMNI_CONSENT_MISSING,
    });
    expect(
      Object.fromEntries(
        invitations.map((i) => [i.recipient_profile_id, i.state]),
      ),
    ).toEqual({ 'r-1': 'DISPATCHED', 'r-2': 'DENIED', 'r-3': 'DISPATCHED' });
    expect(ports.communicationConsent).toHaveBeenCalledWith(T, ORG, 'r-2');
    expect(
      (ports.deliver as jest.Mock).mock.calls.map((c) => c[0].recipientId),
    ).toEqual(['r-1', 'r-3']);
    expect(JSON.stringify(publications[0])).toBe(before);
    expect(
      prisma.alumni_event_invitations.updateMany.mock.calls.every(
        (c) =>
          c[0].where.tenant_id === T &&
          c[0].where.organization_id === ORG &&
          c[0].where.state === 'QUEUED',
      ),
    ).toBe(true);
    // the denial audit carries the code and signal but never the recipient
    expect(JSON.stringify(audits)).not.toContain('r-2');
    // a re-run of the same intent delivers nothing a second time
    await dispatchEventInvitations(
      deps,
      ports,
      PUBLISHER,
      EVENT,
      { intent_id: 'intent-dsp-1', publication_id: pub.publication_id },
      NOW,
    );
    expect(ports.deliver).toHaveBeenCalledTimes(2);
  });

  it('BP-BLUEPRINT-0712-001 FR-008: publishing a newer version supersedes the old one without deleting it, and the old version can no longer dispatch', async () => {
    const { deps, publications } = makeDeps();
    const { ports } = makePorts();
    const first = await publish(deps, ports, 3, 'intent-pub-3');
    await publish(deps, ports, 4, 'intent-pub-4');
    expect(publications.map((p) => [p.event_version, p.state])).toEqual([
      [3, 'SUPERSEDED'],
      [4, 'PUBLISHED'],
    ]);
    expect(
      await codeOf(
        dispatchEventInvitations(
          deps,
          ports,
          PUBLISHER,
          EVENT,
          { intent_id: 'intent-dsp-2', publication_id: first.publication_id },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(ports.deliver).not.toHaveBeenCalled();
    expect(
      await codeOf(
        dispatchEventInvitations(
          deps,
          ports,
          actor(),
          EVENT,
          { intent_id: 'intent-dsp-3', publication_id: first.publication_id },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  });
});
