import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  linkFinanceContribution,
  type FinanceLinkPorts,
} from './alumni-finance-link.helper';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const ctx = {
  tenantId: TENANT,
  actorUserId: 'user-1',
  scope: { tenantWide: false, organizationIds: [ORG] },
} as never;
const body = (o: Record<string, unknown> = {}) =>
  ({
    alumni_id: ALUMNUS,
    relationship_version_id: 'rv',
    finance_settlement_id: 'fs',
    currency: 'KES',
    intent_id: 'i',
    ...o,
  }) as never;
const ports = (o: Partial<FinanceLinkPorts> = {}): FinanceLinkPorts => ({
  relationshipFacts: async () =>
    ({ alumnus_id: ALUMNUS, status: 'current' }) as never,
  schoolCalendar: async () =>
    ({ timezone: 'Africa/Nairobi', timezone_calendar_version: 'tz' }) as never,
  financeSettlement: async () => ({
    currency: 'KES',
    status: 'settled',
    amount: '10.00',
    settled_at: new Date('2026-11-03T07:30:00Z'),
  }),
  financeReference: async () => null,
  ...o,
});
function make(
  p: FinanceLinkPorts,
  linked: unknown = null,
  createError?: unknown,
) {
  const tx = {
    alumni_contribution_families: {
      create: jest.fn(async () => {
        if (createError) throw createError;
        return { id: 'f1' };
      }),
    },
    alumni_contribution_instants: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    alumni: {
      findFirst: jest.fn(async () => ({
        id: ALUMNUS,
        students: { organization_id: ORG },
      })),
    },
    alumni_contribution_families: { findFirst: jest.fn(async () => linked) },
    $transaction: jest.fn(async (cb: any) => cb(tx)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { deps: { prisma, audit, ports: p } as never, tx, audit };
}
const refusalCodes = (audit: { logAwait: jest.Mock }) =>
  audit.logAwait.mock.calls.map((c: any) => c[0].resourceType);

describe('alumni finance link refusal and race branches', () => {
  it('refuses a stale relationship with a 409 and an audited code', async () => {
    const m = make(ports({ relationshipFacts: async () => null }));
    await expect(
      linkFinanceContribution(m.deps, ctx, body()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(refusalCodes(m.audit)).toEqual([
      expect.stringContaining('relationship_stale'),
    ]);
    expect(m.tx.alumni_contribution_families.create).not.toHaveBeenCalled();
  });

  it('refuses a restricted allocation that resolves without an allocation instant', async () => {
    const m = make(
      ports({
        financeReference: async () => ({ currency: 'KES', allocated_at: null }),
      }),
    );
    await expect(
      linkFinanceContribution(
        m.deps,
        ctx,
        body({ restricted_allocation_id: 'ra' }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(refusalCodes(m.audit)).toEqual([
      expect.stringContaining('finance_reference_unreconciled'),
    ]);
    expect(m.tx.alumni_contribution_families.create).not.toHaveBeenCalled();
  });

  it('refuses a settlement already linked to another alumnus and replays for the same alumnus', async () => {
    const other = make(ports(), {
      id: 'f0',
      alumni_id: 'someone-else',
      state: 'RECEIVED_SETTLED',
    });
    await expect(
      linkFinanceContribution(other.deps, ctx, body()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(refusalCodes(other.audit)).toEqual([
      expect.stringContaining('finance_reference_already_linked'),
    ]);
    const same = make(ports(), {
      id: 'f0',
      alumni_id: ALUMNUS,
      state: 'RECEIVED_SETTLED',
    });
    expect(await linkFinanceContribution(same.deps, ctx, body())).toEqual({
      id: 'f0',
      family: 'finance',
      state: 'RECEIVED_SETTLED',
    });
  });

  it('maps a concurrent unique violation to already-linked and rethrows other errors', async () => {
    const race = make(
      ports(),
      null,
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    await expect(
      linkFinanceContribution(race.deps, ctx, body()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(refusalCodes(race.audit)).toEqual([
      expect.stringContaining('finance_reference_already_linked'),
    ]);
    const boom = make(ports(), null, new Error('db down'));
    await expect(
      linkFinanceContribution(boom.deps, ctx, body()),
    ).rejects.toThrow('db down');
  });

  it('writes the receipt and allocation instants in school-local time on success', async () => {
    const m = make(
      ports({
        financeReference: async () => ({
          currency: 'KES',
          allocated_at: new Date('2026-11-04T21:30:00Z'),
        }),
      }),
    );
    const out = await linkFinanceContribution(
      m.deps,
      ctx,
      body({ restricted_allocation_id: 'ra' }),
    );
    expect(out).toEqual({
      id: 'f1',
      family: 'finance',
      state: 'RECEIVED_SETTLED',
    });
    const kinds = m.tx.alumni_contribution_instants.create.mock.calls.map(
      (c: any) => [
        c[0].data.kind,
        c[0].data.local_value,
        c[0].data.organization_id,
      ],
    );
    expect(kinds).toEqual([
      ['receipt', '2026-11-03T10:30:00', ORG],
      ['allocation', '2026-11-05T00:30:00', ORG],
    ]);
  });
});
