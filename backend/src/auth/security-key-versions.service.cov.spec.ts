import { SecurityKeyVersionsService } from './security-key-versions.service';
import type { AuthenticatedRequest } from './authenticated-request.interface';

jest.mock('./security-keys-supply-chain.helper', () => {
  const actual = jest.requireActual('./security-keys-supply-chain.helper');
  return { ...actual, requireCapability: jest.fn() };
});

const row = (id: string) => ({
  id,
  purpose: 'BFF_SESSION_CUSTODY',
  key_id: `k-${id}`,
  state: 'ACTIVE',
  fingerprint_prefix: 'abcd',
  created_at: new Date('2026-01-01T00:00:00Z'),
  rotated_at: null,
  retire_after: null,
});
const req = {
  user: { sub: 'op', tenant_id: 't1' },
} as unknown as AuthenticatedRequest;

describe('SecurityKeyVersionsService.list pagination', () => {
  it('filters by purpose and cursor, pages by limit and returns a next cursor', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row('a'), row('b'), row('c')]);
    const svc = new SecurityKeyVersionsService({
      encryption_key_versions: { findMany },
    } as never);
    const page = await svc.list(req, {
      limit: 2,
      purpose: 'BFF_SESSION_CUSTODY',
      cursor: 'a0',
    } as never);
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { purpose: 'BFF_SESSION_CUSTODY', id: { gt: 'a0' } },
      orderBy: { id: 'asc' },
      take: 3,
    });
    expect(
      page.items.map((i) => (i as { key_id?: string }).key_id ?? i),
    ).toHaveLength(2);
    expect(page.next_cursor).toBe('b');
  });

  it('returns no next cursor on the last page and applies no filters when none are given', async () => {
    const findMany = jest.fn().mockResolvedValue([row('a')]);
    const svc = new SecurityKeyVersionsService({
      encryption_key_versions: { findMany },
    } as never);
    const page = await svc.list(req, {} as never);
    expect(findMany.mock.calls[0][0].where).toEqual({});
    expect(findMany.mock.calls[0][0].take).toBe(26);
    expect(page.next_cursor).toBeNull();
    expect(page.items).toHaveLength(1);
  });
});
