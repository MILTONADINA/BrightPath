import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ApprovedPriceReader } from './approved-price.reader';
import type { PriceListAuthorityPort } from './price-list-authority';
import { PriceListService } from './price-list.service';
import { SchoolOfferService } from './school-offer.service';

/** Transport stub: records the statement text and bound values that arrive. */
function setup(document: unknown = { ok: true, document: { id: 'row-1' } }) {
  const sent: Array<{ text: string; values: unknown[] }> = [];
  const state = { document };
  const locks: string[] = [];
  const prisma = {
    $queryRaw: (statement: Prisma.Sql) => {
      sent.push({ text: statement.text, values: statement.values });
      return Promise.resolve([{ document: state.document }]);
    },
    // The writing transaction: the same stub, locked first.
    $executeRaw: (parts: TemplateStringsArray) => {
      locks.push(parts.join('?'));
      return Promise.resolve(0);
    },
    $transaction: (work: (tx: unknown) => Promise<unknown>) => work(prisma),
  } as Partial<PrismaService> as PrismaService;
  const authority: jest.Mocked<PriceListAuthorityPort> = {
    assert: jest.fn().mockResolvedValue(undefined),
    assertGranted: jest.fn().mockResolvedValue(undefined),
  };
  const reader = new ApprovedPriceReader(prisma);
  return {
    sent,
    locks,
    state,
    authority,
    prisma,
    reader,
    list: new PriceListService(prisma, reader, authority),
    offers: new SchoolOfferService(prisma, authority),
  };
}
const failure = async (work: Promise<unknown>) => {
  const error: unknown = await work.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DomainException);
  const found = error as DomainException;
  return { code: found.code, details: found.details };
};
const offerInput = {
  valid_from: '2027-01-01T00:00:00Z',
  valid_to: '2027-02-01T00:00:00Z',
  entitlement_ends_at: '2027-05-01T00:00:00Z',
  tax_code: 'TEST',
  tax_rate: '0.0000',
  entitlements: { grades: true },
  terms_ref: 'TEST-TERMS',
  intent_id: 'intent-9',
};

describe('price list services (FR-031..FR-034)', () => {
  it('binds exactly the drafted fields, with the payload of the named kind only', async () => {
    const { list, sent, authority } = setup();
    await list.draft('actor-1', {
      kind: 'trial_terms',
      effective_at: '2027-01-01T00:00:00Z',
      intent_id: 'intent-1',
      terms: { length_days: 14 },
      prices: { ignored: true },
    });
    expect(authority.assert).toHaveBeenCalledWith(
      'actor-1',
      'saas.catalog.manage',
      undefined,
    );
    expect(sent[0].text).toContain('public.platform_price_draft(');
    expect(sent[0].values).toEqual([
      'trial_terms',
      '2027-01-01T00:00:00Z',
      '{"length_days":14}',
      'actor-1',
      'intent-1',
    ]);
    await list.draft('actor-1', {
      kind: 'region_map',
      effective_at: '2027-01-01T00:00:00Z',
      intent_id: 'intent-2',
    });
    expect(sent[1].values[2]).toBe('null');
  });

  it('asks the approve capability for both approvals and binds draft or offer, actor and key', async () => {
    const { list, offers, sent, authority } = setup();
    await list.approve('actor-2', 'draft-1', 'intent-3');
    await offers.approve('actor-2', 'offer-1', 'intent-4');
    // Each approval asks twice: before, and inside the writing transaction.
    expect(authority.assert.mock.calls.map((call) => call.slice(0, 2))).toEqual(
      Array(4).fill(['actor-2', 'saas.catalog.approve']),
    );
    expect(sent.map((s) => s.values)).toEqual([
      ['draft-1', 'actor-2', 'intent-3', '[]'],
      ['offer-1', 'actor-2', 'intent-4'],
    ]);
  });

  it('sends only the stated terms of a school offer, never a price or a count', async () => {
    const { offers, sent } = setup();
    await offers.draft('actor-1', 'school-1', {
      ...offerInput,
      ...{ price_amount: '1.00', active_students: '1' },
    });
    expect(sent[0].values.slice(0, 3)).toEqual([
      'school-1',
      'actor-1',
      'intent-9',
    ]);
    const { intent_id, ...terms } = offerInput;
    expect(intent_id).toBe('intent-9');
    expect(JSON.parse(String(sent[0].values[3]))).toEqual(terms);
  });

  it('a refusing authority stops every operation before the database', async () => {
    const { list, offers, sent, authority } = setup();
    authority.assert.mockRejectedValue(new Error('refused'));
    authority.assertGranted.mockRejectedValue(new Error('refused'));
    const work = [
      () =>
        list.draft('a', {
          kind: 'region_map',
          effective_at: 'x',
          intent_id: 'i',
        }),
      () => list.approve('a', 'd', 'i'),
      () => list.list('a', { kind: 'region_map' }),
      () => list.inForce('a'),
      () => offers.draft('a', 's', offerInput),
      () => offers.approve('a', 'o', 'i'),
    ];
    for (const attempt of work)
      await expect(attempt()).rejects.toThrow('refused');
    expect(sent).toEqual([]);
  });

  it('a service built without an authority refuses', async () => {
    const { prisma, reader, sent } = setup();
    const list = new PriceListService(prisma, reader);
    const offers = new SchoolOfferService(prisma);
    for (const attempt of [
      () => list.approve('a', 'd', 'i'),
      () => offers.approve('a', 'o', 'i'),
    ]) {
      expect((await failure(attempt())).code).toBe(
        ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
      );
    }
    expect(sent).toEqual([]);
  });

  it('locks, then asks the authority again inside the writing transaction', async () => {
    const { list, offers, prisma, locks, authority } = setup();
    const order: string[] = [];
    authority.assert.mockImplementation((_a, _c, _r, _t, tx) => {
      order.push(tx ? `again after ${locks.length} lock` : 'first');
      return Promise.resolve();
    });
    await list.draft('a', {
      kind: 'region_map',
      effective_at: 'x',
      intent_id: 'i',
    });
    await offers.approve('a', 'o', 'i');
    expect(order).toEqual([
      'first',
      'again after 1 lock',
      'first',
      'again after 2 lock',
    ]);
    expect(authority.assert).toHaveBeenLastCalledWith(
      'a',
      'saas.catalog.approve',
      undefined,
      undefined,
      prisma,
    );
    expect(locks[0]).toContain('pg_advisory_xact_lock(223211, 1)');
    expect(locks[1]).toContain('pg_advisory_xact_lock(223211, 2)');
  });

  it('writes nothing when the second reading refuses', async () => {
    const { list, sent, authority } = setup();
    authority.assert
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('ended'));
    await expect(list.approve('a', 'd', 'i')).rejects.toThrow('ended');
    expect(sent).toEqual([]);
  });

  it('marks a database refusal as having written nothing', async () => {
    const { list } = setup({ ok: false, reason: 'same_person' });
    await expect(list.approve('a', 'd', 'i')).rejects.toMatchObject({
      provenNoEffect: true,
    });
  });

  it('bounds the page at 100, defaults it to 25 and binds the cursor', async () => {
    const { list, sent } = setup({ items: [], next_cursor: null });
    await list.list('a', { kind: 'price_list', limit: 5000 });
    await list.list('a', { kind: 'price_list', cursor: 'row-9' });
    expect(sent.map((s) => s.values)).toEqual([
      ['price_list', null, 100],
      ['price_list', 'row-9', 25],
    ]);
  });

  it('reads all three parts or none: a missing part is unavailable and refused', async () => {
    const part = { id: 'v' };
    const whole = { price_list: part, region_map: part, trial_terms: part };
    const { list, reader, state } = setup(whole);
    expect(await list.inForce('a')).toEqual({ status: 'available', ...whole });
    expect(await reader.require()).toEqual(whole);
    for (const missing of Object.keys(whole)) {
      state.document = { ...whole, [missing]: null };
      expect((await reader.find()).status).toBe('unavailable');
      expect(await failure(reader.require())).toEqual({
        code: ErrorCode.OFFER_UNAVAILABLE,
        details: { reason: 'no_approved_price_version' },
      });
    }
  });

  it.each([
    ['intent_conflict', ErrorCode.LIFECYCLE_INTENT_CONFLICT],
    ['same_person', ErrorCode.OFFER_APPROVAL_CONFLICT],
    ['not_found', ErrorCode.RESOURCE_NOT_FOUND],
    ['invalid_terms', ErrorCode.VALIDATION_FIELD_INVALID],
    ['currency_mismatch', ErrorCode.OFFER_UNAVAILABLE],
    ['offer_altered', ErrorCode.OFFER_APPROVAL_CONFLICT],
    ['country_changed', ErrorCode.OFFER_APPROVAL_CONFLICT],
    ['school_unavailable', ErrorCode.OFFER_UNAVAILABLE],
  ])('maps the refusal %s to %s', async (reason, code) => {
    const { list } = setup({ ok: false, reason });
    expect(await failure(list.approve('a', 'd', 'i'))).toEqual({
      code,
      details: { reason },
    });
  });

  it('binds the named versions and answers which ones an approval would replace (FR-031)', async () => {
    const would = ['version-1'];
    const { list, sent } = setup({
      ok: false,
      reason: 'supersedes_not_stated',
      would_supersede: would,
    });
    expect(await failure(list.approve('a', 'd', 'i', ['version-2']))).toEqual({
      code: ErrorCode.OFFER_APPROVAL_CONFLICT,
      details: { reason: 'supersedes_not_stated', would_supersede: would },
    });
    expect(sent[0].values).toEqual(['d', 'a', 'i', '["version-2"]']);
  });

  it('an unknown refusal or a missing document is an error, never a success', async () => {
    const { list, state, prisma } = setup({ ok: false, reason: 'other' });
    await expect(list.approve('a', 'd', 'i')).rejects.toThrow(
      'unknown refusal',
    );
    state.document = undefined;
    await expect(list.approve('a', 'd', 'i')).rejects.toThrow(
      'no canonical document',
    );
    prisma.$queryRaw = (() =>
      Promise.resolve([])) as PrismaService['$queryRaw'];
    await expect(list.approve('a', 'd', 'i')).rejects.toThrow(
      'no canonical document',
    );
  });
});
