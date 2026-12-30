import { Prisma } from '@prisma/client';
import {
  listFeeItems,
  toFeeItemResponse,
} from './finance-fee-item-rules.helper';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { resetPurposeKeysForTest } from '../../common/purpose-keys.helper';

const row = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  item_key: 'tuition',
  version: 2,
  status: 'published',
  supersedes_id: null,
  organization_id: 's1',
  academic_year_id: 'ay1',
  term_id: null,
  cohort_grade_level_id: 'g1',
  name: 'Tuition',
  category: 'tuition',
  amount: new Prisma.Decimal('100.5'),
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 14,
  ...over,
});

describe('toFeeItemResponse', () => {
  it('renders the amount with two decimals as a string', () => {
    const out = toFeeItemResponse(row('a'));
    expect(out.amount).toBe('100.50');
    expect(out).toMatchObject({
      id: 'a',
      item_key: 'tuition',
      version: 2,
      due_rule: 'days_after_issue',
      due_offset: 14,
    });
  });
});

describe('listFeeItems', () => {
  const scope = { tenantWide: false, organizationIds: ['s1', 's2'] };
  // G4.2: cursors are HMAC-bound under the server-held LIST_CURSOR key.
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'fee-item-list-spec-root-0123456789';
    resetPurposeKeysForTest();
  });
  const binding = (
    filter: Record<string, unknown>,
    schoolIds: string[] = ['s1', 's2'],
  ) => ({
    endpoint: 'GET /finance/fee-items',
    keyKind: 'id' as const,
    filter,
    tenantId: 't1',
    schoolIds,
  });
  const prismaWith = (rows: unknown[]) => ({
    finance_fee_items: { findMany: jest.fn().mockResolvedValue(rows) },
  });

  it('scopes to tenant and the actor schools and reports completeness', async () => {
    const p = prismaWith([row('a'), row('b')]);
    const out = await listFeeItems(p as never, 't1', scope, {
      limit: 5,
    } as never);
    expect(p.finance_fee_items.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't1', organization_id: { in: ['s1', 's2'] } },
      orderBy: { id: 'asc' },
      take: 6,
    });
    expect(out.data.map((d) => d.id)).toEqual(['a', 'b']);
    expect(out).toMatchObject({ next_cursor: null, complete: true });
  });

  it('narrows to a requested in-scope school and applies year, status and cursor filters', async () => {
    const p = prismaWith([]);
    await listFeeItems(p as never, 't1', scope, {
      limit: 5,
      organization_id: 's2',
      academic_year_id: 'ay1',
      status: 'draft',
      cursor: encodeListCursor(
        'c1',
        binding(
          { organization_id: 's2', academic_year_id: 'ay1', status: 'draft' },
          ['s2'],
        ),
      ),
    } as never);
    expect(p.finance_fee_items.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: { in: ['s2'] },
      academic_year_id: 'ay1',
      status: 'draft',
      id: { gt: 'c1' },
    });
  });

  it('a school outside the actor scope yields an empty school set, never another tenant school', async () => {
    const p = prismaWith([]);
    await listFeeItems(p as never, 't1', scope, {
      organization_id: 'foreign',
    } as never);
    expect(
      p.finance_fee_items.findMany.mock.calls[0][0].where.organization_id,
    ).toEqual({ in: [] });
  });

  it('declares incompleteness and a next cursor when more rows exist', async () => {
    const p = prismaWith([row('a'), row('b'), row('c')]);
    const out = await listFeeItems(p as never, 't1', scope, {
      limit: 2,
    } as never);
    expect(out.data).toHaveLength(2);
    expect(out).toMatchObject({ complete: false });
    expect(decodeListCursorId(out.next_cursor ?? undefined, binding({}))).toBe(
      'b',
    );
  });
});
