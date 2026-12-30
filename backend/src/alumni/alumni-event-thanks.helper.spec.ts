import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { domainError } from './alumni-onboarding-events-contribution.helper';
import {
  composeEventThanks,
  dispatchEventThanks,
  UNCONFIGURED_THANKS_CONTENT_PORTS,
  type AlumniEventThanksPorts,
} from './alumni-event-thanks.helper';

/**
 * FR-014 (BP-BLUEPRINT-0713-THANKS-001) and US-48.9
 * (BP-BLUEPRINT-0713-THANKS-AC-001): separate author and dispatcher
 * authority, server-derived recipient, fresh re-checks at dispatch and a
 * retry that reconciles the original delivery identity.
 */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RECIPIENT = '44444444-4444-4444-8444-444444444444';
const OUTSIDER = '55555555-5555-4555-8555-555555555555';
const AUTHOR = 'author-1';
const DISPATCHER = 'dispatcher-1';
const NOW = new Date('2026-11-12T10:00:00Z');

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const author = () => actor(AUTHOR, 'alumni.event.thanks.author');
const dispatcher = () => actor(DISPATCHER, 'alumni.event.thanks.dispatch');

const composed = {
  id: 'thanks-1',
  event_id: EVENT,
  author_id: AUTHOR,
  recipient_profile_id: RECIPIENT,
  purpose_approval_id: 'purpose-1',
  content_ref: 'tpl.thanks.v1',
  channel: 'EMAIL',
  intent_id: 'compose-intent-1',
  created_at: NOW,
};

function makeDeps() {
  const prisma = {
    alumni_event_publications: {
      findFirst: jest.fn(async () => ({
        id: 'pub-1',
        audience_rule_version_id: 'rule-1',
      })),
    },
    alumni_event_thanks: {
      findFirst: jest.fn(async (): Promise<unknown> => null),
      create: jest.fn(async ({ data }) => ({
        id: 'thanks-1',
        created_at: NOW,
        ...data,
      })),
    },
    alumni_event_thanks_dispatches: {
      findFirst: jest.fn(async (): Promise<unknown> => null),
      create: jest.fn(async ({ data }) => ({
        id: 'dispatch-1',
        delivery_identity: 'delivery-1',
        delivery_state: 'PENDING',
        ...data,
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    alumni_event_registrations: { findFirst: jest.fn(), findMany: jest.fn() },
    alumni_event_ops_check_ins: { findFirst: jest.fn(), findMany: jest.fn() },
    alumni_event_ops_attendance_decisions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit, deps: { prisma, audit } as never };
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

const composeBody = {
  intent_id: 'compose-intent-1',
  organization_id: ORG,
  recipient_participant_id: RECIPIENT,
  content_ref: 'tpl.thanks.v1',
};

describe('FR-014 compose: a current authorized author composes minimum approved content', () => {
  it('FR-014 composes for a server-derived eligible recipient with an in-transaction audit row', async () => {
    const { prisma, audit, deps } = makeDeps();
    const { ports } = makePorts();
    const out = await composeEventThanks(
      deps,
      ports,
      author(),
      EVENT,
      composeBody,
    );
    expect(out).toEqual(
      expect.objectContaining({
        id: 'thanks-1',
        channel: 'EMAIL',
        purpose_approval_id: 'purpose-1',
      }),
    );
    expect(out).not.toHaveProperty('recipient_profile_id');
    const data = prisma.alumni_event_thanks.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      author_id: AUTHOR,
      recipient_profile_id: RECIPIENT,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.event.thanks.composed' }),
      { tx: prisma },
    );
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(RECIPIENT);
  });

  it('FR-014 refuses without the author capability before any domain read', async () => {
    const { prisma, deps } = makeDeps();
    const { ports } = makePorts();
    expect(
      await codeOf(
        composeEventThanks(
          deps,
          ports,
          actor(AUTHOR, 'alumni.event.thanks.dispatch'),
          EVENT,
          composeBody,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(prisma.alumni_event_thanks.findFirst).not.toHaveBeenCalled();
    expect(prisma.alumni_event_publications.findFirst).not.toHaveBeenCalled();
  });

  it('FR-014 refuses a recipient outside the server-derived audience', async () => {
    const { prisma, deps } = makeDeps();
    const { ports } = makePorts();
    expect(
      await codeOf(
        composeEventThanks(deps, ports, author(), EVENT, {
          ...composeBody,
          recipient_participant_id: OUTSIDER,
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
    expect(prisma.alumni_event_thanks.create).not.toHaveBeenCalled();
  });

  it('FR-014 refuses without current communication consent, purpose approval, approved channel or approved content', async () => {
    const cases: Array<
      [
        Parameters<typeof makePorts>[0],
        Partial<typeof composeBody> & { channel?: string },
        ErrorCode,
      ]
    > = [
      [
        { events: { communicationConsent: async () => null } },
        {},
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [
        { events: { thanksPurposeApproval: async () => null } },
        {},
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [{}, { channel: 'SMS' }, ErrorCode.ALUMNI_CONSENT_MISSING],
      [{ contentApproved: false }, {}, ErrorCode.ALUMNI_FIELD_NOT_PERMITTED],
    ];
    for (const [over, body, code] of cases) {
      const { prisma, deps } = makeDeps();
      const { ports } = makePorts(over);
      expect(
        await codeOf(
          composeEventThanks(deps, ports, author(), EVENT, {
            ...composeBody,
            ...body,
          }),
        ),
      ).toBe(code);
      expect(prisma.alumni_event_thanks.create).not.toHaveBeenCalled();
    }
  });

  it('FR-014 answers 404 when the event has no publication in this school', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_event_publications.findFirst.mockResolvedValue(null as never);
    const { ports } = makePorts();
    expect(
      await codeOf(
        composeEventThanks(deps, ports, author(), EVENT, composeBody),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('FR-014 replays the same intent and refuses the same intent with a different request', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_event_thanks.findFirst.mockResolvedValue(composed);
    const { ports } = makePorts();
    expect(
      (await composeEventThanks(deps, ports, author(), EVENT, composeBody)).id,
    ).toBe('thanks-1');
    expect(prisma.alumni_event_thanks.create).not.toHaveBeenCalled();
    expect(
      await codeOf(
        composeEventThanks(deps, ports, author(), EVENT, {
          ...composeBody,
          content_ref: 'tpl.other',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      prisma.alumni_event_thanks.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: ORG });
  });

  it('FR-014 never reads registration, check-in or attendance facts', async () => {
    const { prisma, deps } = makeDeps();
    const { ports } = makePorts();
    await composeEventThanks(deps, ports, author(), EVENT, composeBody);
    prisma.alumni_event_thanks.findFirst
      .mockResolvedValueOnce(composed)
      .mockResolvedValue(composed);
    await dispatchEventThanks(
      deps,
      ports,
      dispatcher(),
      EVENT,
      'thanks-1',
      { intent_id: 'dispatch-intent-1' },
      NOW,
    );
    for (const model of [
      'alumni_event_registrations',
      'alumni_event_ops_check_ins',
      'alumni_event_ops_attendance_decisions',
    ] as const) {
      expect(prisma[model].findFirst).not.toHaveBeenCalled();
      expect(prisma[model].findMany).not.toHaveBeenCalled();
    }
  });
});

describe('US-48.9 dispatch: separate dispatcher, fresh re-checks, reconciled retry', () => {
  const dispatchWith = (
    deps: never,
    ports: AlumniEventThanksPorts,
    who = dispatcher(),
    intent = 'dispatch-intent-1',
  ) =>
    dispatchEventThanks(
      deps,
      ports,
      who,
      EVENT,
      'thanks-1',
      { intent_id: intent },
      NOW,
    );

  function composedDeps() {
    const made = makeDeps();
    made.prisma.alumni_event_thanks.findFirst.mockResolvedValue(composed);
    return made;
  }

  it('US-48.9 sends to the server-derived recipient only, through the sandbox adapter, with the row delivery identity', async () => {
    const { prisma, audit, deps } = composedDeps();
    const { ports, events } = makePorts();
    const out = await dispatchWith(deps, ports);
    expect(out).toEqual({
      thanks_id: 'thanks-1',
      dispatch_id: 'dispatch-1',
      delivery_identity: 'delivery-1',
      delivery_state: 'SENT',
    });
    expect(events.deliver).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'thanks',
        deliveryIdentity: 'delivery-1',
        recipientId: RECIPIENT,
      }),
    );
    expect(
      prisma.alumni_event_thanks_dispatches.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      delivery_state: { in: ['PENDING', 'FAILED'] },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni.event.thanks.dispatched',
      }),
      { tx: prisma },
    );
  });

  it('US-48.9 denies the author dispatching its own thank-you (no separation-of-duties policy exists)', async () => {
    const { prisma, deps } = composedDeps();
    const { ports, events } = makePorts();
    const both = actor(
      AUTHOR,
      'alumni.event.thanks.author',
      'alumni.event.thanks.dispatch',
    );
    expect(await codeOf(dispatchWith(deps, ports, both))).toBe(
      ErrorCode.ALUMNI_EVENT_SEPARATION_REQUIRED,
    );
    expect(events.deliver).not.toHaveBeenCalled();
    expect(prisma.alumni_event_thanks_dispatches.create).not.toHaveBeenCalled();
  });

  it('US-48.9 refuses without the dispatch capability before any domain read', async () => {
    const { prisma, deps } = composedDeps();
    const { ports } = makePorts();
    expect(
      await codeOf(
        dispatchWith(
          deps,
          ports,
          actor(DISPATCHER, 'alumni.event.thanks.author'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(prisma.alumni_event_thanks.findFirst).not.toHaveBeenCalled();
  });

  it('US-48.9 denies the stale dispatch when author, recipient, purpose, channel, consent or content changed before effect', async () => {
    const cases: Array<[Parameters<typeof makePorts>[0], ErrorCode]> = [
      [{ authorCaps: [] }, ErrorCode.ALUMNI_VERSION_STALE],
      [
        { events: { deriveAudience: async () => [OUTSIDER] } },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        {
          events: {
            thanksPurposeApproval: async () => ({
              id: 'purpose-2',
              channel: 'EMAIL',
            }),
          },
        },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        {
          events: {
            thanksPurposeApproval: async () => ({
              id: 'purpose-1',
              channel: 'SMS',
            }),
          },
        },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        { events: { thanksPurposeApproval: async () => null } },
        ErrorCode.ALUMNI_VERSION_STALE,
      ],
      [
        { events: { communicationConsent: async () => null } },
        ErrorCode.ALUMNI_CONSENT_MISSING,
      ],
      [{ contentApproved: false }, ErrorCode.ALUMNI_VERSION_STALE],
    ];
    for (const [over, code] of cases) {
      const { prisma, deps } = composedDeps();
      const { ports, events } = makePorts(over);
      expect(await codeOf(dispatchWith(deps, ports))).toBe(code);
      expect(events.deliver).not.toHaveBeenCalled();
      expect(
        prisma.alumni_event_thanks_dispatches.create,
      ).not.toHaveBeenCalled();
    }
  });

  it('US-48.9 denies a substituted dispatcher once another dispatcher owns the delivery identity', async () => {
    const { prisma, deps } = composedDeps();
    prisma.alumni_event_thanks_dispatches.findFirst.mockImplementation(
      async ({ where }: { where: { thanks_id?: string } }) =>
        where.thanks_id
          ? {
              id: 'dispatch-1',
              thanks_id: 'thanks-1',
              dispatcher_id: 'dispatcher-0',
              delivery_identity: 'delivery-1',
              delivery_state: 'PENDING',
              intent_id: 'x-intent-0',
            }
          : null,
    );
    const { ports, events } = makePorts();
    expect(await codeOf(dispatchWith(deps, ports))).toBe(
      ErrorCode.ALUMNI_VERSION_STALE,
    );
    expect(events.deliver).not.toHaveBeenCalled();
  });

  it('US-48.9 retry after an indeterminate delivery reconciles the original delivery identity', async () => {
    const { prisma, deps } = composedDeps();
    const deliver = jest
      .fn()
      .mockRejectedValueOnce(new Error('socket hang up'))
      .mockResolvedValueOnce('SENT');
    const { ports } = makePorts({ events: { deliver } });
    await expect(dispatchWith(deps, ports)).rejects.toThrow('socket hang up');
    const pending = {
      id: 'dispatch-1',
      thanks_id: 'thanks-1',
      dispatcher_id: DISPATCHER,
      delivery_identity: 'delivery-1',
      delivery_state: 'PENDING',
      intent_id: 'dispatch-intent-1',
    };
    prisma.alumni_event_thanks_dispatches.findFirst.mockResolvedValue(pending);
    const out = await dispatchWith(deps, ports);
    expect(out.delivery_state).toBe('SENT');
    expect(prisma.alumni_event_thanks_dispatches.create).toHaveBeenCalledTimes(
      1,
    );
    expect(deliver.mock.calls.map((c) => c[0].deliveryIdentity)).toEqual([
      'delivery-1',
      'delivery-1',
    ]);
  });

  it('US-48.9 a replay after SENT answers the committed fact without a second delivery', async () => {
    const { prisma, deps } = composedDeps();
    prisma.alumni_event_thanks_dispatches.findFirst.mockResolvedValue({
      id: 'dispatch-1',
      thanks_id: 'thanks-1',
      dispatcher_id: DISPATCHER,
      delivery_identity: 'delivery-1',
      delivery_state: 'SENT',
      intent_id: 'dispatch-intent-1',
    });
    const { ports, events } = makePorts();
    expect((await dispatchWith(deps, ports)).delivery_state).toBe('SENT');
    expect(events.deliver).not.toHaveBeenCalled();
  });

  it('US-48.9 refuses an intent already used for another thank-you', async () => {
    const { prisma, deps } = composedDeps();
    prisma.alumni_event_thanks_dispatches.findFirst.mockImplementation(
      async ({ where }: { where: { intent_id?: string } }) =>
        where.intent_id
          ? {
              id: 'dispatch-9',
              thanks_id: 'thanks-9',
              dispatcher_id: DISPATCHER,
              delivery_identity: 'delivery-9',
              delivery_state: 'SENT',
              intent_id: 'dispatch-intent-1',
            }
          : null,
    );
    const { ports } = makePorts();
    expect(await codeOf(dispatchWith(deps, ports))).toBe(
      ErrorCode.ALUMNI_INTENT_REUSED,
    );
  });

  it('US-48.9 a FAILED delivery is recorded as FAILED, never inferred SENT', async () => {
    const { deps } = composedDeps();
    const { ports } = makePorts({
      events: { deliver: async () => 'FAILED' as const },
    });
    expect((await dispatchWith(deps, ports)).delivery_state).toBe('FAILED');
  });

  it('US-48.9 an unadmitted provider leaves the dispatch PENDING and refuses', async () => {
    const { prisma, deps } = composedDeps();
    const { ports } = makePorts({
      events: {
        deliver: async () => {
          throw domainError(ErrorCode.ALUMNI_PROVIDER_UNADMITTED);
        },
      },
    });
    expect(await codeOf(dispatchWith(deps, ports))).toBe(
      ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    );
    expect(
      prisma.alumni_event_thanks_dispatches.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('US-48.9 a cross-scope thank-you answers 404 and every lookup carries tenant and school predicates', async () => {
    const { prisma, deps } = makeDeps();
    const { ports } = makePorts();
    expect(await codeOf(dispatchWith(deps, ports))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(
      prisma.alumni_event_thanks.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      id: 'thanks-1',
      event_id: EVENT,
    });
  });

  it('US-48.9 the shipped content and event ports refuse every thank-you (deny by default)', async () => {
    const { deps } = makeDeps();
    const ports: AlumniEventThanksPorts = {
      events: UNCONFIGURED_EVENT_OPS_PORTS,
      content: UNCONFIGURED_THANKS_CONTENT_PORTS,
      grants: { capabilitiesFor: async () => new Set() },
    };
    expect(
      await codeOf(
        composeEventThanks(deps, ports, author(), EVENT, composeBody),
      ),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
  });
});
