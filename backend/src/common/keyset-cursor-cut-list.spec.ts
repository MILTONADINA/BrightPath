// API-PAGE-AC-002: a row that changes between two pages never turns the next
// page into a short list presented as complete. Real list functions, over a
// Prisma double wrapped as PrismaService wraps its client.
import { BadRequestException } from '@nestjs/common';
import { listExeatRequests } from '../boarding/boarding-operational-list.helper';
import { CommunicationsPagesService } from '../communication/communications-pages.service';
import { applyCallerCursorScope } from './keyset-cursor-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from './keyset-pagination.helper';
import {
  cursorNaming,
  type FakeRow,
  fakeTable,
} from './testing/scoped-cursor-fake.spec-helper';

const TENANT = 'tenant-a';
const SCHOOL = 'school-1';
const at = (day: number) => new Date(Date.UTC(2026, 0, day));
const ids = (rows: unknown) => (rows as FakeRow[]).map((r) => r.id);

/** Five rows of the caller's own list, newest first: r1 .. r5. */
function fiveRows(extra: (n: number) => Record<string, unknown>): FakeRow[] {
  return [1, 2, 3, 4, 5].map((n) => ({
    id: `r${n}`,
    tenant_id: TENANT,
    created_at: at(20 - n),
    ...extra(n),
  }));
}

describe('API-PAGE-AC-002: NOT { status } on the real communications list', () => {
  it('keeps the rest of the list when the first unseen row is deleted', async () => {
    const rows = fiveRows(() => ({ status: 'sent', sender_id: null }));
    const prisma = applyCallerCursorScope({
      communications: fakeTable(rows),
      communication_recipients: { groupBy: jest.fn().mockResolvedValue([]) },
    });
    const service = new CommunicationsPagesService(prisma as never);
    const first = await service.findPage(TENANT, { limit: 2 });
    rows[2].status = 'deleted';
    const second = await service.findPage(TENANT, {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(ids(second.data)).toEqual(['r4', 'r5']);
  });
});

describe('API-PAGE-AC-002: deleted_at inside a relation on the real exeat list', () => {
  it('keeps the rest of the list when the first unseen learner is removed', async () => {
    const rows = fiveRows(() => ({
      students: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    }));
    const prisma = applyCallerCursorScope({ exeat_requests: fakeTable(rows) });
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const first = await listExeatRequests(
      prisma as never,
      TENANT,
      { limit: 2 },
      scope,
    );
    (rows[2].students as { deleted_at: Date | null }).deleted_at = at(1);
    const second = await listExeatRequests(
      prisma as never,
      TENANT,
      { limit: 2, after: first.meta.nextCursor! },
      scope,
    );
    expect(ids(second.data)).toEqual(['r4', 'r5']);
  });
});

function client(rows: FakeRow[]) {
  return applyCallerCursorScope({ items: fakeTable(rows) });
}

function page(
  rows: FakeRow[],
  where: Record<string, unknown>,
  after: string,
  take = 10,
) {
  return client(rows).items.findMany({
    where,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    ...createdAtCursorArgs(decodeCreatedAtCursor(after)),
    take,
  });
}

const atCursor = (id: string) =>
  Buffer.from(JSON.stringify({ version: 3, id, position: 'at' })).toString(
    'base64url',
  );

describe('API-PAGE-AC-002: a miss is an error, never an empty complete page', () => {
  const own = { tenant_id: TENANT, organization_id: SCHOOL };

  it.each([
    ['was hard deleted', (rows: FakeRow[]) => void rows.splice(2, 1)],
    [
      'moved to a sibling school',
      (rows: FakeRow[]) => void (rows[2].organization_id = 'school-2'),
    ],
    [
      'left a filter whose role is not known',
      (rows: FakeRow[]) => void (rows[2].category = 'other'),
    ],
  ])('refuses the page when the first unseen row %s', async (_n, change) => {
    const rows = fiveRows(() => ({ organization_id: SCHOOL, category: 'a' }));
    change(rows);
    await expect(
      page(rows, { ...own, category: 'a' }, atCursor('r3')),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses when a relation status that may be the caller scope changes', async () => {
    const rows = fiveRows(() => ({ membership: { status: 'active' } }));
    (rows[2].membership as { status: string }).status = 'ended';
    await expect(
      page(
        rows,
        { tenant_id: TENANT, membership: { is: { status: 'active' } } },
        atCursor('r3'),
      ),
    ).rejects.toThrow('Invalid pagination cursor');
  });

  it('never widens an OR whose branch is only a state filter', async () => {
    const rows = fiveRows((n) => ({ status: 'open', author_id: `u${n}` }));
    rows[2].status = 'draft';
    await expect(
      page(
        rows,
        { tenant_id: TENANT, OR: [{ status: 'open' }, { author_id: 'u1' }] },
        atCursor('r3'),
      ),
    ).rejects.toThrow('Invalid pagination cursor');
  });

  it('never widens a NOT that also carries a non-state condition', async () => {
    const rows = fiveRows(() => ({ status: 'open', audience: 'all' }));
    Object.assign(rows[2], { status: 'gone', audience: 'hidden' });
    await expect(
      page(
        rows,
        { tenant_id: TENANT, NOT: { status: 'gone', audience: 'hidden' } },
        atCursor('r3'),
      ),
    ).rejects.toThrow('Invalid pagination cursor');
  });

  it('drops state under AND, OR and a to-one relation, keeping the rest', async () => {
    const rows = fiveRows(() => ({
      organization_id: SCHOOL,
      is_active: true,
      parent: { organization_id: SCHOOL, deleted_at: null, is_archived: false },
    }));
    const where = {
      tenant_id: TENANT,
      AND: [{ OR: [{ organization_id: SCHOOL, is_active: true }] }],
      parent: {
        is: {
          organization_id: { in: [SCHOOL] },
          deleted_at: null,
          is_archived: false,
        },
      },
    };
    rows[2].is_active = false;
    Object.assign(rows[2].parent as object, {
      deleted_at: at(1),
      is_archived: true,
    });
    expect(ids(await page(rows, where, atCursor('r3')))).toEqual(['r4', 'r5']);
  });
});

describe('API-PAGE-AC-002: a last-returned (version 2) cursor whose row left', () => {
  it('skips no row when that row is soft-deleted between pages', async () => {
    const rows = fiveRows(() => ({ deleted_at: null }));
    rows[1].deleted_at = at(1);
    const second = await page(
      rows,
      { tenant_id: TENANT, deleted_at: null },
      cursorNaming('r2'),
    );
    expect(ids(second)).toEqual(['r3', 'r4', 'r5']);
  });
});
