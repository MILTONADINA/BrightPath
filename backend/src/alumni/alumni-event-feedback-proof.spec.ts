import { Prisma } from '@prisma/client';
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
 * Feature 48 proof: BP-BLUEPRINT-0713-SURVEY-001 FR-013 through the real
 * feedback helper. Only Prisma and the audit sink are doubled.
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

type Row = Record<string, unknown>;
const grantFor = (participantId: string, over: Row = {}): Row => ({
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
const eq = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) =>
    v && typeof v === 'object'
      ? (row[k] as Date) <= (v as { lte: Date }).lte
      : row[k] === v,
  );

function world(grants: Row[]) {
  const responses: Row[] = [];
  const audits: Row[] = [];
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
        async ({ where }: { where: Row }) =>
          grants
            .filter((g) => eq(g, where))
            .sort(
              (a, b) =>
                (b.granted_at as Date).getTime() -
                (a.granted_at as Date).getTime(),
            )[0] ?? null,
      ),
    },
    alumni_event_feedback_responses: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          responses.find((r) => eq(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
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
  const audit = { logAwait: jest.fn(async (e: Row) => void audits.push(e)) };
  const deps: Parameters<typeof submitEventFeedback>[0] = {
    prisma: prismaClientDouble(prisma),
    audit: auditOver(audit.logAwait),
    policyPorts: ADMITTED_PORTS,
  };
  return {
    prisma,
    responses,
    audits,
    deps,
  };
}
const input = (over: Partial<FeedbackInput> = {}): FeedbackInput => ({
  tenantId: T,
  organizationId: ORG,
  principalId: 'principal-1',
  eventId: EVENT,
  intentId: 'intent-f-1',
  participantId: P1,
  answers: [
    { question_ref: 'q2', choice_ref: 'b' },
    { question_ref: 'q1', choice_ref: 'a' },
  ],
  ...over,
});

describe('BP-BLUEPRINT-0713-SURVEY-001 FR-013 event feedback', () => {
  it('BP-BLUEPRINT-0713-SURVEY-001 FR-013: a participant with the exact grant completes once with a retained version and receipt and answers stay out of the audit', async () => {
    const w = world([grantFor(P1)]);
    const res = await submitEventFeedback(w.deps, input(), NOW);
    expect(res).toMatchObject({
      event_id: EVENT,
      version: 1,
      receipt_id: 'rcpt-1',
      audience: 'EVENT_ORGANISERS',
    });
    expect(w.responses[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      grant_id: 'grant-1',
      participant_id: P1,
      event_id: EVENT,
      intent_id: 'intent-f-1',
    });
    expect(w.responses[0].answers).toEqual([
      { question_ref: 'q1', choice_ref: 'a' },
      { question_ref: 'q2', choice_ref: 'b' },
    ]);
    expect(JSON.stringify(w.audits)).not.toMatch(/choice_ref|"a"|"b"/);
    expect(
      w.prisma.alumni_event_feedback_grants.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: ORG,
      id: 'grant-1',
      event_id: EVENT,
      participant_id: P1,
      purpose: 'EVENT_FEEDBACK',
      granted_at: { lte: NOW },
      withdrawn_at: null,
    });
    // one response per grant: a second intent is refused, the same intent replays the receipt
    expect(
      await codeOf(
        submitEventFeedback(w.deps, input({ intentId: 'intent-f-2' }), NOW),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect((await submitEventFeedback(w.deps, input(), NOW)).receipt_id).toBe(
      'rcpt-1',
    );
    expect(
      await codeOf(
        submitEventFeedback(
          w.deps,
          input({ answers: [{ question_ref: 'q1', choice_ref: 'z' }] }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(w.responses).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0713-SURVEY-001 FR-013: a participant who declined, withdrew or holds a grant for another event or purpose is excluded and nothing is stored', async () => {
    const cases: Array<[string, Row[]]> = [
      ['no grant (attended only)', []],
      [
        'withdrawn',
        [grantFor(P1, { withdrawn_at: new Date('2026-11-05T00:00:00Z') })],
      ],
      ['wrong purpose', [grantFor(P1, { purpose: 'MARKETING' })]],
      [
        'grant in the future',
        [grantFor(P1, { granted_at: new Date('2026-12-01T00:00:00Z') })],
      ],
    ];
    for (const [name, grants] of cases) {
      const w = world(grants);
      expect({
        name,
        code: await codeOf(submitEventFeedback(w.deps, input(), NOW)),
      }).toEqual({ name, code: ErrorCode.ALUMNI_CONSENT_MISSING });
      expect(w.responses).toHaveLength(0);
    }
    const elsewhere = world([grantFor(P1, { event_id: OTHER_EVENT })]);
    expect(
      await codeOf(submitEventFeedback(elsewhere.deps, input(), NOW)),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
    expect(elsewhere.responses).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0713-SURVEY-001 FR-013: a withdrawal landing between the read and the write, as in a queued or offline retry, excludes the submission without touching another participant', async () => {
    const grants = [grantFor(P1), grantFor(P2)];
    const w = world(grants);
    w.prisma.$executeRaw.mockImplementationOnce(async () => {
      grants[0].withdrawn_at = new Date('2026-11-12T09:59:00Z');
      return 1;
    });
    expect(await codeOf(submitEventFeedback(w.deps, input(), NOW))).toBe(
      ErrorCode.ALUMNI_CONSENT_MISSING,
    );
    expect(w.responses).toHaveLength(0);
    // the other participant's own grant is unaffected and still completes
    const other = await submitEventFeedback(
      w.deps,
      input({
        principalId: 'principal-2',
        participantId: P2,
        intentId: 'intent-f-3',
      }),
      NOW,
    );
    expect(other).toMatchObject({ receipt_id: 'rcpt-1', event_id: EVENT });
    expect(w.responses).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0713-SURVEY-001 FR-013: a principal that is not this participant in this event learns nothing (404) and a concurrent loser replays its own receipt', async () => {
    const w = world([grantFor(P1), grantFor(P2)]);
    expect(
      await codeOf(
        submitEventFeedback(w.deps, input({ principalId: 'principal-2' }), NOW),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        submitEventFeedback(w.deps, input({ principalId: 'stranger' }), NOW),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        submitEventFeedback(w.deps, input({ eventId: OTHER_EVENT }), NOW),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      w.prisma.alumni_event_feedback_grants.findFirst,
    ).not.toHaveBeenCalled();
    expect(w.responses).toHaveLength(0);
    // a unique-key loss with a committed twin for the same intent answers that receipt
    const created =
      w.prisma.alumni_event_feedback_responses.create.getMockImplementation()!;
    w.prisma.alumni_event_feedback_responses.create.mockImplementationOnce(
      async (arg: { data: Row }) => {
        await created(arg);
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        });
      },
    );
    const raced = await submitEventFeedback(
      w.deps,
      input({ intentId: 'intent-f-4' }),
      NOW,
    );
    expect(raced.receipt_id).toBe('rcpt-1');
    expect(w.responses).toHaveLength(1);
  });
});
