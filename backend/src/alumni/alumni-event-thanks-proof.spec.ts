import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  UNCONFIGURED_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import {
  composeEventThanks,
  dispatchEventThanks,
  type AlumniEventThanksPorts,
} from './alumni-event-thanks.helper';

/**
 * Feature 48 proof: BP-BLUEPRINT-0713-THANKS-001 FR-014 through the real
 * compose and dispatch helpers on a stateful in-memory thanks ledger. Only
 * Prisma, audit and the cross-feature ports are doubled.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RECIPIENT = '44444444-4444-4444-8444-444444444444';
const OUTSIDER = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-12T10:00:00Z');
const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const AUTHOR = actor('author-1', 'alumni.event.thanks.author');
const DISPATCHER = actor('dispatcher-1', 'alumni.event.thanks.dispatch');
const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Row = Record<string, unknown>;
const eq = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) =>
    v && typeof v === 'object' ? true : row[k] === v,
  );

function world() {
  const thanks: Row[] = [];
  const dispatches: Row[] = [];
  const attendance = jest.fn();
  const prisma = {
    alumni_event_publications: {
      findFirst: jest.fn(async (_a: unknown) => ({
        id: 'pub-1',
        audience_rule_version_id: 'rule-1',
      })),
    },
    alumni_event_thanks: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          thanks.find((r) => eq(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `thanks-${thanks.length + 1}`,
          created_at: NOW,
          ...data,
        };
        thanks.push(row);
        return row;
      }),
    },
    alumni_event_thanks_dispatches: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          dispatches.find((r) => eq(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (dispatches.some((r) => r.thanks_id === data.thanks_id))
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row = {
          id: `dsp-${dispatches.length + 1}`,
          delivery_identity: `delivery-${dispatches.length + 1}`,
          delivery_state: 'PENDING',
          ...data,
        };
        dispatches.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; delivery_state: { in: string[] } };
          data: Row;
        }) => {
          const hit = dispatches.filter(
            (r) =>
              r.id === where.id &&
              where.delivery_state.in.includes(r.delivery_state as string),
          );
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
      ),
    },
    alumni_event_registrations: { findFirst: attendance, findMany: attendance },
    alumni_event_ops_check_ins: { findFirst: attendance, findMany: attendance },
    alumni_event_ops_attendance_decisions: {
      findFirst: attendance,
      findMany: attendance,
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    prisma,
    audit,
    thanks,
    dispatches,
    attendance,
    deps: { prisma, audit } as never,
  };
}

function makePorts(
  over: {
    events?: Partial<AlumniEventOpsPorts>;
    authorCaps?: AlumniOecCapability[];
    contentApproved?: boolean;
  } = {},
) {
  const events: AlumniEventOpsPorts = {
    ...UNCONFIGURED_EVENT_OPS_PORTS,
    deriveAudience: jest.fn(async () => [RECIPIENT]),
    communicationConsent: jest.fn(async () => ({ receiptId: 'receipt-1' })),
    thanksPurposeApproval: jest.fn(async () => ({
      id: 'purpose-1',
      channel: 'EMAIL',
    })),
    deliver: jest.fn(async () => 'SENT' as const),
    ...over.events,
  };
  const ports: AlumniEventThanksPorts = {
    events,
    content: {
      approvedThanksContent: jest.fn(async () => over.contentApproved ?? true),
    },
    grants: {
      capabilitiesFor: jest.fn(
        async () =>
          new Set<AlumniOecCapability>(
            over.authorCaps ?? ['alumni.event.thanks.author'],
          ),
      ),
    },
  };
  return { ports, events };
}
const compose = {
  intent_id: 'intent-tc-1',
  organization_id: ORG,
  recipient_participant_id: RECIPIENT,
  content_ref: 'tpl.thanks.v1',
};

describe('BP-BLUEPRINT-0713-THANKS-001 FR-014 thank-you compose and dispatch', () => {
  it('BP-BLUEPRINT-0713-THANKS-001 FR-014: only an author composes approved content for a server-derived consented recipient and attendance or registration facts are never read', async () => {
    const w = world();
    const { ports, events } = makePorts();
    const out = await composeEventThanks(w.deps, ports, AUTHOR, EVENT, compose);
    expect(out).toMatchObject({
      event_id: EVENT,
      content_ref: 'tpl.thanks.v1',
      channel: 'EMAIL',
      purpose_approval_id: 'purpose-1',
    });
    expect(w.thanks[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      author_id: 'author-1',
      recipient_profile_id: RECIPIENT,
    });
    expect(events.deriveAudience).toHaveBeenCalledWith(T, ORG, 'rule-1');
    expect(events.communicationConsent).toHaveBeenCalledWith(T, ORG, RECIPIENT);
    expect(w.attendance).not.toHaveBeenCalled();
    expect(
      await codeOf(
        composeEventThanks(w.deps, ports, DISPATCHER, EVENT, {
          ...compose,
          intent_id: 'intent-tc-2',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(w.thanks).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0713-THANKS-001 FR-014: unapproved content, an unapproved purpose or channel, an outsider and a recipient without consent each compose nothing', async () => {
    const cases: Array<
      [
        string,
        Parameters<typeof makePorts>[0],
        Record<string, unknown>,
        ErrorCode,
      ]
    > = [
      [
        'unapproved content',
        { contentApproved: false },
        {},
        ErrorCode.ALUMNI_FIELD_NOT_PERMITTED,
      ],
      [
        'no purpose approval',
        { events: { thanksPurposeApproval: jest.fn(async () => null) } },
        {},
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [
        'channel mismatch',
        {},
        { channel: 'SMS' },
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [
        'outsider recipient',
        {},
        { recipient_participant_id: OUTSIDER },
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [
        'consent withdrawn',
        { events: { communicationConsent: jest.fn(async () => null) } },
        {},
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
    ];
    for (const [name, over, extra, code] of cases) {
      const w = world();
      expect({
        name,
        code: await codeOf(
          composeEventThanks(w.deps, makePorts(over).ports, AUTHOR, EVENT, {
            ...compose,
            ...extra,
          }),
        ),
      }).toEqual({ name, code });
      expect(w.thanks).toHaveLength(0);
    }
  });

  it('BP-BLUEPRINT-0713-THANKS-001 FR-014: the author cannot dispatch its own text, and a dispatcher cannot compose', async () => {
    const w = world();
    const { ports, events } = makePorts();
    await composeEventThanks(w.deps, ports, AUTHOR, EVENT, compose);
    const both = actor(
      'author-1',
      'alumni.event.thanks.author',
      'alumni.event.thanks.dispatch',
    );
    expect(
      await codeOf(
        dispatchEventThanks(
          w.deps,
          ports,
          both,
          EVENT,
          'thanks-1',
          { intent_id: 'intent-td-1' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_SEPARATION_REQUIRED);
    expect(
      await codeOf(
        dispatchEventThanks(
          w.deps,
          ports,
          AUTHOR,
          EVENT,
          'thanks-1',
          { intent_id: 'intent-td-2' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(events.deliver).not.toHaveBeenCalled();
    expect(w.dispatches).toHaveLength(0);
    expect(
      await codeOf(
        dispatchEventThanks(
          w.deps,
          ports,
          DISPATCHER,
          'other-event',
          'thanks-1',
          { intent_id: 'intent-td-3' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('BP-BLUEPRINT-0713-THANKS-001 FR-014: a changed author, recipient, purpose or consent before effect denies the stale dispatch with nothing delivered or reserved', async () => {
    const stale: Array<[string, Parameters<typeof makePorts>[0], ErrorCode]> = [
      ['author revoked', { authorCaps: [] }, ErrorCode.ALUMNI_VERSION_STALE],
      [
        'recipient left the audience',
        { events: { deriveAudience: jest.fn(async () => [OUTSIDER]) } },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        'purpose approval changed',
        {
          events: {
            thanksPurposeApproval: jest.fn(async () => ({
              id: 'purpose-2',
              channel: 'EMAIL',
            })),
          },
        },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        'channel changed',
        {
          events: {
            thanksPurposeApproval: jest.fn(async () => ({
              id: 'purpose-1',
              channel: 'SMS',
            })),
          },
        },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        'consent withdrawn',
        { events: { communicationConsent: jest.fn(async () => null) } },
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [
        'content no longer approved',
        { contentApproved: false },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
    ];
    for (const [name, over, code] of stale) {
      const w = world();
      await composeEventThanks(
        w.deps,
        makePorts().ports,
        AUTHOR,
        EVENT,
        compose,
      );
      const later = makePorts(over);
      expect({
        name,
        code: await codeOf(
          dispatchEventThanks(
            w.deps,
            later.ports,
            DISPATCHER,
            EVENT,
            'thanks-1',
            { intent_id: 'intent-td-4' },
            NOW,
          ),
        ),
      }).toEqual({ name, code });
      expect(later.events.deliver).not.toHaveBeenCalled();
      expect(w.dispatches).toHaveLength(0);
    }
  });

  it('BP-BLUEPRINT-0713-THANKS-001 FR-014: a retry after a failed delivery reuses the original delivery identity, a sent thank-you is never sent twice, and another dispatcher is refused', async () => {
    const w = world();
    const failing = makePorts({
      events: {
        deliver: jest
          .fn()
          .mockResolvedValueOnce('FAILED')
          .mockResolvedValue('SENT'),
      },
    });
    await composeEventThanks(w.deps, failing.ports, AUTHOR, EVENT, compose);
    const first = await dispatchEventThanks(
      w.deps,
      failing.ports,
      DISPATCHER,
      EVENT,
      'thanks-1',
      { intent_id: 'intent-td-5' },
      NOW,
    );
    expect(first).toMatchObject({
      thanks_id: 'thanks-1',
      delivery_identity: 'delivery-1',
      delivery_state: 'FAILED',
    });
    const retry = await dispatchEventThanks(
      w.deps,
      failing.ports,
      DISPATCHER,
      EVENT,
      'thanks-1',
      { intent_id: 'intent-td-5' },
      NOW,
    );
    expect(retry).toMatchObject({
      dispatch_id: first.dispatch_id,
      delivery_identity: 'delivery-1',
      delivery_state: 'SENT',
    });
    const calls = (failing.events.deliver as jest.Mock).mock.calls.map(
      (c) => c[0],
    );
    expect(calls.map((c) => c.deliveryIdentity)).toEqual([
      'delivery-1',
      'delivery-1',
    ]);
    expect(calls[0]).toMatchObject({ kind: 'thanks', recipientId: RECIPIENT });
    expect(w.dispatches).toHaveLength(1);
    await dispatchEventThanks(
      w.deps,
      failing.ports,
      DISPATCHER,
      EVENT,
      'thanks-1',
      { intent_id: 'intent-td-5' },
      NOW,
    );
    expect(failing.events.deliver).toHaveBeenCalledTimes(2);
    expect(
      await codeOf(
        dispatchEventThanks(
          w.deps,
          failing.ports,
          actor('dispatcher-2', 'alumni.event.thanks.dispatch'),
          EVENT,
          'thanks-1',
          { intent_id: 'intent-td-6' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });
});
