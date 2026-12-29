import { ErrorCode } from '../common/errors/error-codes';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { auditOver } from './alumni-doubles.spec-helper';
import {
  submitEventFeedback,
  type FeedbackInput,
} from './alumni-event-feedback.helper';
import {
  ADMITTED_PORTS,
  grantReceipts,
} from './governed-policies/governed-policy.spec-helper';

/**
 * FR-013 / US-48.8 behaviour: feedback needs the exact grant for event,
 * participant and purpose; one response per grant with retained version and
 * receipt; declined or withdrawn participants are excluded, including queued
 * and offline retries; attendance alone never authorizes the submission.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const OTHER_EVENT = '33333333-3333-4333-8333-333333333334';
const P1 = '55555555-5555-4555-8555-555555555551';
const P2 = '55555555-5555-4555-8555-555555555552';
const NOW = new Date('2026-11-12T10:00:00Z');

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Grant = {
  id: string;
  tenant_id: string;
  organization_id: string;
  event_id: string;
  participant_id: string;
  purpose: string;
  audience: string;
  granted_at: Date;
  withdrawn_at: Date | null;
};

const grant = (participantId: string, over: Partial<Grant> = {}): Grant => ({
  id: `grant-${participantId.slice(-1)}`,
  tenant_id: T,
  organization_id: ORG,
  event_id: EVENT,
  participant_id: participantId,
  purpose: 'EVENT_FEEDBACK',
  audience: 'EVENT_ORGANISERS',
  granted_at: new Date('2026-11-01T00:00:00Z'),
  withdrawn_at: null,
  ...over,
});

/** principal-1 is bound to P1's graduate, principal-2 to P2's. */
function makeDeps(grants: Grant[], opts: { attendedOnly?: boolean } = {}) {
  const responses: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) =>
    Object.entries(where).every(([k, v]) =>
      v && typeof v === 'object'
        ? (row[k] as Date) <= (v as { lte: Date }).lte
        : row[k] === v,
    );
  const prisma = {
    alumni_identity_bindings: {
      findFirst: jest.fn(
        async ({ where }: { where: { principal_id: string } }) =>
          where.principal_id === 'principal-1'
            ? { student_id: 'stu-1' }
            : where.principal_id === 'principal-2'
              ? { student_id: 'stu-2' }
              : null,
      ),
    },
    alumni_event_registrations: {
      findFirst: jest.fn(
        async ({
          where,
        }: {
          where: {
            id: string;
            event_id: string;
            alumni: { is: { student_id: string } };
          };
        }) => {
          const owner: Record<string, string> = {
            [P1]: 'stu-1',
            [P2]: 'stu-2',
          };
          return where.event_id === EVENT &&
            owner[where.id] === where.alumni.is.student_id
            ? { id: where.id }
            : null;
        },
      ),
    },
    alumni_event_feedback_grants: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          opts.attendedOnly
            ? null
            : (grants.find((g) => matches(g, where)) ?? null),
      ),
    },
    alumni_event_feedback_responses: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          responses.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `resp-${responses.length + 1}`,
          receipt_id: `rcpt-${responses.length + 1}`,
          created_at: NOW,
          ...data,
        };
        responses.push(row);
        return row;
      }),
    },
    alumni_governed_policy_receipts: grantReceipts(grants),
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  const deps: Parameters<typeof submitEventFeedback>[0] = {
    prisma: prismaClientDouble(prisma),
    audit: auditOver(audit.logAwait),
    policyPorts: ADMITTED_PORTS,
  };
  return {
    deps,
    prisma,
    audit,
    responses,
  };
}

const input = (over: Partial<FeedbackInput> = {}): FeedbackInput => ({
  tenantId: T,
  organizationId: ORG,
  principalId: 'principal-1',
  eventId: EVENT,
  intentId: 'feedback-intent-0001',
  participantId: P1,
  answers: [
    { question_ref: 'venue', choice_ref: 'good' },
    { question_ref: 'agenda', choice_ref: 'ok' },
  ],
  ...over,
});

describe('FR-013 US-48.8 event feedback under the exact grant', () => {
  it('US-48.8 a participant with the exact grant completes once with a retained version, receipt and audience', async () => {
    const h = makeDeps([grant(P1)]);
    const result = await submitEventFeedback(h.deps, input(), NOW);
    expect(result).toEqual({
      id: 'resp-1',
      event_id: EVENT,
      version: 1,
      receipt_id: 'rcpt-1',
      audience: 'EVENT_ORGANISERS',
      submitted_at: NOW.toISOString(),
    });
    const created =
      h.prisma.alumni_event_feedback_responses.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      grant_id: 'grant-1',
      version: 1,
    });
    const auditEntry = h.audit.logAwait.mock.calls.find(
      ([e]) =>
        (e as { resourceType: string }).resourceType ===
        'alumni.event.feedback.submitted',
    );
    expect(auditEntry?.[1]).toHaveProperty('tx');
    expect(JSON.stringify(auditEntry?.[0])).not.toContain('good');
  });

  it('US-48.8 a retry of the same intent answers the committed receipt without a second response', async () => {
    const h = makeDeps([grant(P1)]);
    const first = await submitEventFeedback(h.deps, input(), NOW);
    const retry = await submitEventFeedback(
      h.deps,
      input({ answers: [...input().answers].reverse() }),
      NOW,
    );
    expect(retry).toEqual(first);
    expect(
      h.prisma.alumni_event_feedback_responses.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('FR-013 a second response under the same grant with another intent is refused', async () => {
    const h = makeDeps([grant(P1)]);
    await submitEventFeedback(h.deps, input(), NOW);
    expect(
      await codeOf(
        submitEventFeedback(
          h.deps,
          input({ intentId: 'feedback-intent-0002' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(
      await codeOf(
        submitEventFeedback(
          h.deps,
          input({ answers: [{ question_ref: 'venue', choice_ref: 'poor' }] }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('US-48.8 a withdrawn participant is excluded, including a queued or offline retry composed before withdrawal', async () => {
    const h = makeDeps([
      grant(P1),
      grant(P2, { withdrawn_at: new Date('2026-11-11T00:00:00Z') }),
    ]);
    const queued = input({
      principalId: 'principal-2',
      participantId: P2,
      intentId: 'offline-queued-0001',
    });
    expect(await codeOf(submitEventFeedback(h.deps, queued, NOW))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
    expect(await codeOf(submitEventFeedback(h.deps, queued, NOW))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
    const signals = h.audit.logAwait.mock.calls.map(
      ([e]) => (e as { changes?: { signal?: string } }).changes?.signal,
    );
    expect(signals).toEqual(['purpose_grant_missing', 'purpose_grant_missing']);
    // Other event outcomes are unchanged: participant 1 still completes.
    await expect(
      submitEventFeedback(h.deps, input(), NOW),
    ).resolves.toMatchObject({ version: 1 });
    expect(h.responses).toHaveLength(1);
  });

  it('FR-013 a participant who declined (no grant) is excluded and attendance alone never authorizes', async () => {
    const h = makeDeps([], { attendedOnly: true });
    expect(await codeOf(submitEventFeedback(h.deps, input(), NOW))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
    expect(
      h.prisma.alumni_event_feedback_responses.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-013 a grant for another event, another purpose or not yet effective does not authorize', async () => {
    for (const g of [
      grant(P1, { event_id: OTHER_EVENT }),
      grant(P1, { purpose: 'EVENT_MEDIA' }),
      grant(P1, { granted_at: new Date('2026-11-13T00:00:00Z') }),
    ]) {
      const h = makeDeps([g]);
      expect(await codeOf(submitEventFeedback(h.deps, input(), NOW))).toBe(
        ErrorCode.ALUMNI_CONSENT_MISSING,
      );
    }
  });

  it('FR-013 a withdrawal racing the write leaves the submission refused (re-read under the grant lock)', async () => {
    const g = grant(P1);
    const h = makeDeps([g]);
    h.prisma.$executeRaw.mockImplementationOnce(async () => {
      g.withdrawn_at = NOW;
      return 1;
    });
    expect(await codeOf(submitEventFeedback(h.deps, input(), NOW))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
    expect(
      h.prisma.alumni_event_feedback_responses.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-013 a principal who is not the participant (or another participant id) answers 404', async () => {
    const h = makeDeps([grant(P1), grant(P2)]);
    expect(
      await codeOf(
        submitEventFeedback(h.deps, input({ principalId: 'principal-2' }), NOW),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        submitEventFeedback(h.deps, input({ principalId: 'stranger' }), NOW),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      h.prisma.alumni_event_feedback_grants.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-013 every read carries the tenant and leaf-school predicates', async () => {
    const h = makeDeps([grant(P1)]);
    await submitEventFeedback(h.deps, input(), NOW);
    for (const [args] of h.prisma.alumni_event_feedback_grants.findFirst.mock
      .calls) {
      expect(args.where).toMatchObject({ tenant_id: T, organization_id: ORG });
    }
    for (const [args] of h.prisma.alumni_event_feedback_responses.findFirst.mock
      .calls) {
      expect(args.where).toMatchObject({ tenant_id: T, organization_id: ORG });
    }
    expect(
      h.prisma.alumni_identity_bindings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: ORG });
  });

  it('FR-013 a concurrent same-intent submission that lost the unique race answers the winner receipt', async () => {
    const { Prisma } = await import('@prisma/client');
    const h = makeDeps([grant(P1)]);
    const create = h.prisma.alumni_event_feedback_responses.create;
    const real = create.getMockImplementation()!;
    create.mockImplementationOnce(
      async (args: { data: Record<string, unknown> }) => {
        await real(args);
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'x',
        });
      },
    );
    const result = await submitEventFeedback(h.deps, input(), NOW);
    expect(result).toMatchObject({
      id: 'resp-1',
      event_id: EVENT,
      version: 1,
      receipt_id: 'rcpt-1',
    });
    expect(h.responses).toHaveLength(1);
  });

  it('FR-013 a unique race lost to another intent is the one-response-per-grant refusal; other failures rethrow', async () => {
    const { Prisma } = await import('@prisma/client');
    const h = makeDeps([grant(P1)]);
    h.prisma.alumni_event_feedback_responses.create.mockImplementationOnce(
      async () => {
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'x',
        });
      },
    );
    expect(await codeOf(submitEventFeedback(h.deps, input(), NOW))).toBe(
      ErrorCode.ALUMNI_INTENT_REUSED,
    );
    h.prisma.alumni_event_feedback_responses.create.mockImplementationOnce(
      async () => {
        throw new Error('boom');
      },
    );
    await expect(submitEventFeedback(h.deps, input(), NOW)).rejects.toThrow(
      'boom',
    );
  });
});
