import { Prisma } from '@prisma/client';
import {
  assertCorrectionIsAppend,
  replayCorrectionIntent,
  writeCorrectionLink,
} from './rights-case-correction-helper';
import { loadScopedCase } from './privacy-rights-scope.helper';

jest.mock('./privacy-rights-scope.helper', () => ({
  ...jest.requireActual('./privacy-rights-scope.helper'),
  loadScopedCase: jest.fn(),
}));

const actor = {
  tenantId: 't1',
  userId: 'u1',
  scope: { tenantWide: false, organizationIds: ['s1'] },
};
const dto = (over: Record<string, unknown> = {}) =>
  ({
    fact_domain: 'student',
    superseded_fact_ref: 'old',
    new_fact_ref: 'new',
    reason: 'typo',
    intent_id: 'i1',
    ...over,
  }) as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('assertCorrectionIsAppend', () => {
  it('accepts a linked superseding append', () => {
    expect(() => assertCorrectionIsAppend(dto())).not.toThrow();
  });
  it('refuses a correction that does not link a new fact to the superseded one', () => {
    expect(() =>
      assertCorrectionIsAppend(dto({ new_fact_ref: 'old' })),
    ).toThrow('A correction must link a new fact to the superseded one');
    expect(() => assertCorrectionIsAppend(dto({ new_fact_ref: '' }))).toThrow();
  });
});

describe('writeCorrectionLink', () => {
  const tx = () => ({
    correction_links: { create: jest.fn().mockResolvedValue({ id: 'cl1' }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  });
  const caseRow = (over: Record<string, unknown> = {}) => ({
    case_type: 'CORRECTION',
    status: 'DECIDED',
    decision: 'GRANTED',
    ...over,
  });

  it.each([['DECIDED'], ['FULFILLING']])(
    'appends a link and audits it for a %s correction case',
    async (status) => {
      const t = tx();
      (loadScopedCase as jest.Mock).mockResolvedValue(caseRow({ status }));
      const out = await writeCorrectionLink(
        t as never,
        actor,
        'case1',
        dto({ propagation: [{ target: 'sis', state: 'PENDING', extra: 'x' }] }),
      );
      expect(out).toEqual({ id: 'cl1' });
      expect(loadScopedCase).toHaveBeenCalledWith(t, actor, 'case1');
      expect(t.correction_links.create.mock.calls[0][0].data).toEqual({
        tenant_id: 't1',
        case_id: 'case1',
        fact_domain: 'student',
        superseded_fact_ref: 'old',
        new_fact_ref: 'new',
        reason: 'typo',
        propagation: [{ target: 'sis', state: 'PENDING' }],
        actor_id: 'u1',
        intent_id: 'i1',
      });
      expect(t.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'privacy.correction_link.appended',
        resource_id: 'case1',
        changes: { fact_domain: 'student' },
      });
    },
  );

  it('defaults propagation to an empty list', async () => {
    const t = tx();
    (loadScopedCase as jest.Mock).mockResolvedValue(caseRow());
    await writeCorrectionLink(t as never, actor, 'case1', dto());
    expect(t.correction_links.create.mock.calls[0][0].data.propagation).toEqual(
      [],
    );
  });

  it.each([
    ['not a correction case', { case_type: 'ACCESS' }],
    ['not yet decided', { status: 'OPEN' }],
    ['undecided', { decision: null }],
    ['denied', { decision: 'DENIED' }],
  ])('refuses a case that is %s without writing', async (_n, over) => {
    const t = tx();
    (loadScopedCase as jest.Mock).mockResolvedValue(caseRow(over));
    await expect(
      writeCorrectionLink(t as never, actor, 'case1', dto()),
    ).rejects.toBeDefined();
    expect(t.correction_links.create).not.toHaveBeenCalled();
    expect(t.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('replayCorrectionIntent', () => {
  const prismaWith = (prior: unknown) => ({
    correction_links: { findFirst: jest.fn().mockResolvedValue(prior) },
  });

  it('rethrows non-unique errors without querying', async () => {
    const p = prismaWith(null);
    const boom = new Error('boom');
    await expect(
      replayCorrectionIntent(p as never, actor, 'case1', dto(), boom),
    ).rejects.toBe(boom);
    expect(p.correction_links.findFirst).not.toHaveBeenCalled();
  });

  it('returns the prior link of the same request, scoped by tenant, intent and case', async () => {
    const prior = {
      id: 'cl1',
      superseded_fact_ref: 'old',
      new_fact_ref: 'new',
    };
    const p = prismaWith(prior);
    await expect(
      replayCorrectionIntent(p as never, actor, 'case1', dto(), unique()),
    ).resolves.toBe(prior);
    expect(p.correction_links.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      intent_id: 'i1',
      case_id: 'case1',
    });
  });

  it('refuses a missing prior or a different request under the same intent', async () => {
    await expect(
      replayCorrectionIntent(
        prismaWith(null) as never,
        actor,
        'case1',
        dto(),
        unique(),
      ),
    ).rejects.toBeDefined();
    await expect(
      replayCorrectionIntent(
        prismaWith({
          superseded_fact_ref: 'other',
          new_fact_ref: 'new',
        }) as never,
        actor,
        'case1',
        dto(),
        unique(),
      ),
    ).rejects.toBeDefined();
    await expect(
      replayCorrectionIntent(
        prismaWith({
          superseded_fact_ref: 'old',
          new_fact_ref: 'other',
        }) as never,
        actor,
        'case1',
        dto(),
        unique(),
      ),
    ).rejects.toBeDefined();
  });
});
