import { ErrorCode } from '../common/errors/error-codes';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import {
  composeEventThanks,
  dispatchEventThanks,
  UNCONFIGURED_THANKS_CONTENT_PORTS,
  type AlumniEventThanksPorts,
} from './alumni-event-thanks.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RECIPIENT = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-11-12T10:00:00Z');
const unique = Object.assign(new Error('dup'), { code: 'P2002' });
const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected refusal');
};
const actor = (userId: string, cap: string) =>
  ({
    tenantId: T,
    organizationId: ORG,
    userId,
    capabilities: new Set([cap]),
  }) as never;
const row = {
  id: 'thanks-1',
  event_id: EVENT,
  author_id: 'author-1',
  recipient_profile_id: RECIPIENT,
  purpose_approval_id: 'purpose-1',
  content_ref: 'tpl',
  channel: 'EMAIL',
  intent_id: 'i1',
  created_at: NOW,
};
const body = {
  intent_id: 'i1',
  recipient_participant_id: RECIPIENT,
  content_ref: 'tpl',
};

function setup(pub: unknown = { id: 'pub', audience_rule_version_id: 'r1' }) {
  const prisma: Record<string, any> = {
    alumni_event_publications: { findFirst: jest.fn(async () => pub) },
    alumni_event_thanks: {
      findFirst: jest.fn(async (): Promise<unknown> => null),
      create: jest.fn(),
    },
    alumni_event_thanks_dispatches: {
      findFirst: jest.fn(async (): Promise<unknown> => null),
      create: jest.fn(),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  const ports: AlumniEventThanksPorts = {
    events: {
      ...UNCONFIGURED_EVENT_OPS_PORTS,
      deriveAudience: jest.fn(async () => [RECIPIENT]),
      communicationConsent: jest.fn(async () => ({ receiptId: 'r' })),
      thanksPurposeApproval: jest.fn(async () => ({
        id: 'purpose-1',
        channel: 'EMAIL',
      })),
      deliver: jest.fn(async () => 'SENT' as const),
    },
    content: { approvedThanksContent: jest.fn(async () => true) },
    grants: {
      capabilitiesFor: jest.fn(
        async () => new Set(['alumni.event.thanks.author']),
      ) as never,
    },
  };
  return { prisma, audit, ports, deps: { prisma, audit } as never };
}

describe('thanks compose/dispatch race and edge branches', () => {
  it('rethrows a non-unique create failure on compose', async () => {
    const s = setup();
    s.prisma.alumni_event_thanks.create.mockRejectedValue(new Error('boom'));
    await expect(
      composeEventThanks(
        s.deps,
        s.ports,
        actor('author-1', 'alumni.event.thanks.author'),
        EVENT,
        body,
      ),
    ).rejects.toThrow('boom');
  });

  it('replays the concurrent winner when compose loses the intent race', async () => {
    const s = setup();
    s.prisma.alumni_event_thanks.create.mockRejectedValue(unique);
    s.prisma.alumni_event_thanks.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    const out = await composeEventThanks(
      s.deps,
      s.ports,
      actor('author-1', 'alumni.event.thanks.author'),
      EVENT,
      body,
    );
    expect(out).toMatchObject({ id: 'thanks-1', channel: 'EMAIL' });
    expect(out).not.toHaveProperty('recipient_profile_id');
  });

  it('refuses intent reuse when the compose race has no winner', async () => {
    const s = setup();
    s.prisma.alumni_event_thanks.create.mockRejectedValue(unique);
    expect(
      await code(
        composeEventThanks(
          s.deps,
          s.ports,
          actor('author-1', 'alumni.event.thanks.author'),
          EVENT,
          body,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('treats a missing publication at recipient derivation as ineligible', async () => {
    const s = setup();
    s.prisma.alumni_event_publications.findFirst
      .mockResolvedValueOnce({ id: 'p', audience_rule_version_id: 'r' })
      .mockResolvedValueOnce(null);
    await expect(
      composeEventThanks(
        s.deps,
        s.ports,
        actor('author-1', 'alumni.event.thanks.author'),
        EVENT,
        body,
      ),
    ).rejects.toBeDefined();
    expect(s.ports.events.communicationConsent).not.toHaveBeenCalled();
    expect(s.prisma.alumni_event_thanks.create).not.toHaveBeenCalled();
  });

  const dispatchSetup = () => {
    const s = setup();
    s.prisma.alumni_event_thanks.findFirst.mockResolvedValue(row);
    return s;
  };
  const disp = actor('dispatcher-1', 'alumni.event.thanks.dispatch');
  const pending = {
    id: 'd1',
    thanks_id: 'thanks-1',
    dispatcher_id: 'dispatcher-1',
    delivery_identity: 'del',
    delivery_state: 'PENDING',
    intent_id: 'di',
  };

  it('rethrows a non-unique reserve failure', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockRejectedValue(
      new Error('db down'),
    );
    await expect(
      dispatchEventThanks(s.deps, s.ports, disp, EVENT, 'thanks-1', {
        intent_id: 'di',
      }),
    ).rejects.toThrow('db down');
    expect(s.ports.events.deliver).not.toHaveBeenCalled();
  });

  it('refuses intent reuse when the reserve race has no winner', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockRejectedValue(unique);
    expect(
      await code(
        dispatchEventThanks(s.deps, s.ports, disp, EVENT, 'thanks-1', {
          intent_id: 'di',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('refuses a substituted dispatcher that won the reserve race', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockRejectedValue(unique);
    s.prisma.alumni_event_thanks_dispatches.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...pending, dispatcher_id: 'someone-else' });
    expect(
      await code(
        dispatchEventThanks(s.deps, s.ports, disp, EVENT, 'thanks-1', {
          intent_id: 'di',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(s.ports.events.deliver).not.toHaveBeenCalled();
  });

  it('continues with its own dispatch when the reserve race winner is itself, and answers SENT winner without delivering', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockRejectedValue(unique);
    s.prisma.alumni_event_thanks_dispatches.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...pending, delivery_state: 'SENT' });
    const out = await dispatchEventThanks(
      s.deps,
      s.ports,
      disp,
      EVENT,
      'thanks-1',
      { intent_id: 'di' },
    );
    expect(out).toEqual({
      thanks_id: 'thanks-1',
      dispatch_id: 'd1',
      delivery_identity: 'del',
      delivery_state: 'SENT',
    });
    expect(s.ports.events.deliver).not.toHaveBeenCalled();
  });

  it('answers the committed state when another attempt settled the dispatch first', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockResolvedValue(pending);
    s.prisma.alumni_event_thanks_dispatches.updateMany.mockResolvedValue({
      count: 0,
    });
    s.prisma.alumni_event_thanks_dispatches.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...pending, delivery_state: 'SENT' });
    const out = await dispatchEventThanks(
      s.deps,
      s.ports,
      disp,
      EVENT,
      'thanks-1',
      { intent_id: 'di' },
      NOW,
    );
    expect(out.delivery_state).toBe('SENT');
    expect(
      s.prisma.alumni_event_thanks_dispatches.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      dispatcher_id: 'dispatcher-1',
    });
  });

  it('falls back to the in-memory dispatch when the settled row cannot be re-read', async () => {
    const s = dispatchSetup();
    s.prisma.alumni_event_thanks_dispatches.create.mockResolvedValue(pending);
    s.prisma.alumni_event_thanks_dispatches.updateMany.mockResolvedValue({
      count: 0,
    });
    const out = await dispatchEventThanks(
      s.deps,
      s.ports,
      disp,
      EVENT,
      'thanks-1',
      { intent_id: 'di' },
      NOW,
    );
    expect(out.delivery_state).toBe('PENDING');
  });

  it('the unconfigured content port denies every content approval', async () => {
    await expect(
      UNCONFIGURED_THANKS_CONTENT_PORTS.approvedThanksContent(
        T,
        ORG,
        EVENT,
        'p',
        'c',
      ),
    ).resolves.toBe(false);
  });
});
