import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  IDENTITY_CONTEXT_SELECTION_FLAG_ENV,
  identityContextSelectionEnabled,
  selectBoundContext,
  type ContextSelectionContext,
} from './identity-context-selection.helper';

/**
 * FR-015 / US-21.6 / FR-009: context selection revalidates live role rows,
 * binds the accepted selection to the verified session in one transaction
 * with its audit fact, is ZERO_OR_ONE by intent, ignores forged tenant input
 * and writes nothing while the server flag identity.context-selection is OFF.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const SESSION = '33333333-3333-4333-8333-333333333333';
const ORG_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const FORGED_TENANT = '99999999-9999-4999-8999-999999999999';
const INTENT = '44444444-4444-4444-8444-444444444444';
const ON = { [IDENTITY_CONTEXT_SELECTION_FLAG_ENV]: 'on' };
const OFF = {};

type Row = Record<string, unknown>;

/** In-memory store whose $transaction commits only when the callback resolves. */
function fakePrisma(opts: { failAudit?: boolean } = {}) {
  const selections: Row[] = [];
  const audits: Row[] = [];
  function api(sel: Row[], aud: Row[]) {
    return {
      identity_context_selections: {
        findFirst: jest.fn(async ({ where }: { where: Row }) => {
          const hit = sel.find((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          );
          return hit ? { ...hit } : null;
        }),
        create: jest.fn(async ({ data }: { data: Row }) => {
          if (
            sel.some(
              (r) =>
                r.tenant_id === data.tenant_id &&
                r.principal_id === data.principal_id &&
                r.intent_id === data.intent_id,
            )
          ) {
            throw Object.assign(new Error('unique'), { code: 'P2002' });
          }
          sel.push({ ...data });
          return data;
        }),
      },
      ...auditFactsFake(),
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          if (opts.failAudit && data.action === 'identity.context.selected') {
            throw new Error('audit write failed');
          }
          aud.push({ ...data });
          return data;
        }),
      },
    };
  }
  const root = api(selections, audits);
  const prisma = {
    ...root,
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const stagedSel = selections.map((r) => ({ ...r }));
      const stagedAud = audits.map((r) => ({ ...r }));
      const out = await fn(api(stagedSel, stagedAud));
      selections.splice(0, selections.length, ...stagedSel);
      audits.splice(0, audits.length, ...stagedAud);
      return out;
    }),
  };
  return { prisma: prisma as never, selections, audits };
}

function ctx(
  over: Partial<ContextSelectionContext> = {},
): ContextSelectionContext {
  return {
    tenantId: TENANT,
    principalId: PRINCIPAL,
    sessionId: SESSION,
    now: new Date('2026-11-12T08:00:00Z'),
    ...over,
  };
}

const bothSchools = [
  { role: 'teacher', organization_id: ORG_A },
  { role: 'teacher', organization_id: ORG_B },
];

function expectDenied(error: unknown) {
  expect(error).toBeInstanceOf(DomainException);
  expect((error as DomainException).code).toBe(
    ErrorCode.IDENTITY_CONTEXT_DENIED,
  );
}

describe('FR-015 / US-21.6 / FR-009 bound context selection', () => {
  it('flag reads exactly "on" from server env; anything else is OFF', () => {
    expect(identityContextSelectionEnabled(ON)).toBe(true);
    for (const v of [undefined, '', 'true', '1', 'ON', 'On']) {
      expect(
        identityContextSelectionEnabled({
          [IDENTITY_CONTEXT_SELECTION_FLAG_ENV]: v,
        }),
      ).toBe(false);
    }
  });

  it('a removed membership is denied while the other stays selectable (BP-BLUEPRINT-0044-R01)', async () => {
    const { prisma, selections, audits } = fakePrisma();
    const liveAfterRemoval = [{ role: 'teacher', organization_id: ORG_B }];

    const denied = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      liveAfterRemoval,
      { intent_id: INTENT, organization_id: ORG_A },
    ).catch((e: unknown) => e);
    expectDenied(denied);
    expect(selections).toHaveLength(0);

    const ok = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      liveAfterRemoval,
      {
        intent_id: '55555555-5555-4555-8555-555555555555',
        organization_id: ORG_B,
      },
    );
    expect(ok).toEqual({ tenant_id: TENANT, organization_id: ORG_B });
    expect(selections).toHaveLength(1);

    // The denial fact is identifier-free.
    const denial = audits.find((a) => a.action === 'identity.context.denied');
    expect(denial).toBeDefined();
    expect(denial!.user_id).toBeNull();
    expect(denial!.school_id).toBeNull();
    expect(denial!.resource_id).toBeNull();
    expect(JSON.stringify(denial)).not.toContain(ORG_A);
    expect(JSON.stringify(denial)).not.toContain(PRINCIPAL);
    expect(JSON.stringify(denial)).not.toContain(SESSION);
  });

  it('a forged body tenant is ignored; scope comes from the verified session (BP-BLUEPRINT-0077-R01)', async () => {
    const { prisma, selections } = fakePrisma();
    const forgedBody = {
      intent_id: INTENT,
      organization_id: ORG_A,
      tenant_id: FORGED_TENANT,
      session_id: 'forged-session',
    } as never;
    const out = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      bothSchools,
      forgedBody,
    );
    expect(out.tenant_id).toBe(TENANT);
    expect(selections[0].tenant_id).toBe(TENANT);
    expect(selections[0].session_id).toBe(SESSION);

    // A school the principal holds no live row in is denied before effect.
    const denied = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      bothSchools,
      {
        intent_id: '66666666-6666-4666-8666-666666666666',
        organization_id: FORGED_TENANT,
      },
    ).catch((e: unknown) => e);
    expectDenied(denied);
    expect(selections).toHaveLength(1);
  });

  it('no verified session id: refused and nothing is bound', async () => {
    const { prisma, selections } = fakePrisma();
    const denied = await selectBoundContext(
      { prisma, env: ON },
      ctx({ sessionId: null }),
      bothSchools,
      { intent_id: INTENT, organization_id: ORG_A },
    ).catch((e: unknown) => e);
    expectDenied(denied);
    expect(selections).toHaveLength(0);
  });

  it('the selection row and its audit fact commit together', async () => {
    const ok = fakePrisma();
    await selectBoundContext(
      { prisma: ok.prisma, env: ON },
      ctx(),
      bothSchools,
      {
        intent_id: INTENT,
        organization_id: ORG_A,
      },
    );
    expect(ok.selections).toHaveLength(1);
    const fact = ok.audits.find(
      (a) => a.action === 'identity.context.selected',
    );
    expect(fact).toMatchObject({
      tenant_id: TENANT,
      user_id: PRINCIPAL,
      school_id: ORG_A,
      resource_type: 'identity_context_selection',
      resource_id: ok.selections[0].id,
      status: 'success',
    });

    const failing = fakePrisma({ failAudit: true });
    await expect(
      selectBoundContext(
        { prisma: failing.prisma, env: ON },
        ctx(),
        bothSchools,
        {
          intent_id: INTENT,
          organization_id: ORG_A,
        },
      ),
    ).rejects.toThrow('audit write failed');
    expect(failing.selections).toHaveLength(0);
    expect(failing.audits).toHaveLength(0);
  });

  it('replaying the same intent returns the same outcome and writes nothing more', async () => {
    const { prisma, selections, audits } = fakePrisma();
    const body = { intent_id: INTENT, organization_id: ORG_A };
    const first = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      bothSchools,
      body,
    );
    const second = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      bothSchools,
      body,
    );
    expect(second).toEqual(first);
    expect(selections).toHaveLength(1);
    expect(
      audits.filter((a) => a.action === 'identity.context.selected'),
    ).toHaveLength(1);
  });

  it('the same intent with a different request is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const { prisma, selections } = fakePrisma();
    await selectBoundContext({ prisma, env: ON }, ctx(), bothSchools, {
      intent_id: INTENT,
      organization_id: ORG_A,
    });
    const err = await selectBoundContext(
      { prisma, env: ON },
      ctx(),
      bothSchools,
      {
        intent_id: INTENT,
        organization_id: ORG_B,
      },
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(selections).toHaveLength(1);
  });

  it("flag OFF keeps today's behaviour and writes nothing, even on denial", async () => {
    const { prisma, selections, audits } = fakePrisma();
    const out = await selectBoundContext(
      { prisma, env: OFF },
      ctx(),
      bothSchools,
      {
        intent_id: INTENT,
        organization_id: ORG_A,
      },
    );
    expect(out).toEqual({ tenant_id: TENANT, organization_id: ORG_A });
    const denied = await selectBoundContext(
      { prisma, env: OFF },
      ctx(),
      bothSchools,
      {
        intent_id: INTENT,
        organization_id: FORGED_TENANT,
      },
    ).catch((e: unknown) => e);
    expectDenied(denied);
    expect(selections).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });
});
