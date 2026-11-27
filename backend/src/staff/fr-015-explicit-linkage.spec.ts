/**
 * FR-015 (BP-EMPLOYMENT-IDENTITY-LINK-001): a person, employment and account
 * are linked only by an explicit proof record with a distinct verifier.
 * Matching attributes never produce a link; the recorded-link list shows a
 * row only after such a verified link exists, and only inside the caller's
 * tenant and school.
 */
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import type { EmploymentRelationshipsLinkageDto } from './dto/employment-relationships.dto';

const TENANT = '00000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const SIBLING_LEAF = '00000000-0000-4000-8000-0000000000bb';
const STAFF_A = '00000000-0000-4000-8000-00000000000a';
const STAFF_B = '00000000-0000-4000-8000-00000000000b';
const EMP = '00000000-0000-4000-8000-000000000030';
const ACTOR = '00000000-0000-4000-8000-000000000020';
const VERIFIER = '00000000-0000-4000-8000-000000000021';
const leafScope = { tenantWide: false, organizationIds: [LEAF] };

type Row = Record<string, unknown> & {
  id: string;
  tenant_id: string;
  organization_id: string;
};

/** Minimal in-memory store shared by both services. */
function makeStore() {
  const linkages: Row[] = [];
  const writes: string[] = [];
  const shared = {
    id: 'twin',
    national_id: 'GHA-7123-4567-0',
    phone: '+233 24 123 4567',
    users: {
      email: 'akua.mensah@example.org',
      first_name: 'Akua',
      last_name: 'Mensah',
      phone: null,
    },
  };
  const staffRows = [
    { ...shared, id: STAFF_A },
    { ...shared, id: STAFF_B },
  ];
  const matchesOrg = (row: Row, and: Array<Record<string, unknown>>) =>
    and.every((term) => {
      const org = term.organization_id as string | { in: string[] } | undefined;
      if (org === undefined) return true;
      return typeof org === 'string'
        ? row.organization_id === org
        : org.in.includes(row.organization_id);
    });
  const tx = {
    staff: {
      findFirst: jest.fn().mockResolvedValue({ id: STAFF_A }),
      findMany: jest
        .fn()
        .mockImplementation(({ take }: { take: number }) =>
          Promise.resolve(staffRows.slice(0, take)),
        ),
    },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({ id: VERIFIER }),
      create: jest.fn(() => writes.push('public_users.create')),
    },
    hr_employments: { findFirst: jest.fn().mockResolvedValue({ id: EMP }) },
    hr_linkages: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }: { where: Row }) =>
          Promise.resolve(
            linkages.find(
              (l) =>
                l.tenant_id === where.tenant_id &&
                l.intent_id === where.intent_id,
            ) ?? null,
          ),
        ),
      findMany: jest
        .fn()
        .mockImplementation(
          ({
            where,
            take,
          }: {
            where: {
              tenant_id: string;
              AND: Array<Record<string, unknown>>;
              id?: { gt: string };
            };
            take: number;
          }) =>
            Promise.resolve(
              linkages
                .filter(
                  (l) =>
                    l.tenant_id === where.tenant_id &&
                    matchesOrg(l, where.AND) &&
                    (!where.id || l.id > where.id.gt),
                )
                .sort((a, b) => (a.id < b.id ? -1 : 1))
                .slice(0, take),
            ),
        ),
      create: jest.fn().mockImplementation(({ data }: { data: Row }) => {
        const row = {
          id: `00000000-0000-4000-8000-00000000010${linkages.length}`,
          created_at: new Date('2026-11-12T00:00:00Z'),
          ...data,
        };
        linkages.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    linkages,
    writes,
    tx,
    record: new EmploymentRelationshipsLinkageService(prisma as never),
    review: new EmploymentRelationshipsDuplicatesService(prisma as never),
  };
}

const dto = (
  over: Partial<EmploymentRelationshipsLinkageDto> = {},
): EmploymentRelationshipsLinkageDto => ({
  intent_id: '00000000-0000-4000-8000-000000000099',
  kind: 'person_employment',
  scope_kind: 'LEAF',
  organization_id: LEAF,
  left_ref: STAFF_A,
  right_ref: EMP,
  proof_ref: 'signed-offer-letter-ref',
  verified_by: VERIFIER,
  ...over,
});

describe('FR-015 explicit, verified linkage only', () => {
  it('matching attributes alone leave zero links, merges, accounts, payees and bank destinations', async () => {
    const s = makeStore();
    const signals = await s.review.possibleDuplicates(TENANT, leafScope, {
      organization_id: LEAF,
    });
    expect(signals.data).toHaveLength(1);
    expect(s.linkages).toHaveLength(0);
    expect(s.tx.hr_linkages.create).not.toHaveBeenCalled();
    expect(s.tx.public_users.create).not.toHaveBeenCalled();
    expect(s.writes).toEqual([]);
    expect(
      (
        await s.review.listLinkages(TENANT, leafScope, {
          organization_id: LEAF,
        })
      ).data,
    ).toEqual([]);
  });

  it('a self-verified or payee link is refused and the list stays empty', async () => {
    const s = makeStore();
    await expect(
      s.record.record(TENANT, leafScope, dto({ verified_by: ACTOR }), ACTOR),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      s.record.record(
        TENANT,
        leafScope,
        dto({
          kind: 'employment_payee',
          intent_id: '00000000-0000-4000-8000-000000000098',
        }),
        ACTOR,
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(s.linkages).toHaveLength(0);
    expect(
      (
        await s.review.listLinkages(TENANT, leafScope, {
          organization_id: LEAF,
        })
      ).data,
    ).toEqual([]);
  });

  it('a distinct verified link appears in the list as verified, with no proof or verifier exposed', async () => {
    const s = makeStore();
    await s.record.record(TENANT, leafScope, dto(), ACTOR);
    expect(s.linkages).toHaveLength(1);
    const page = await s.review.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
    });
    expect(page.data).toEqual([
      expect.objectContaining({
        kind: 'person_employment',
        scope_kind: 'LEAF',
        left_ref: STAFF_A,
        right_ref: EMP,
        state: 'verified',
      }),
    ]);
    const body = JSON.stringify(page);
    expect(body).not.toContain('signed-offer-letter-ref');
    expect(body).not.toContain(VERIFIER);
    expect(body).not.toContain(ACTOR);
    // Pending links are never stored: the review queue is the signal list.
    expect(
      (
        await s.review.listLinkages(TENANT, leafScope, {
          organization_id: LEAF,
          state: 'pending',
        })
      ).data,
    ).toEqual([]);
    // Recording a link merges nothing and creates no account.
    expect(s.writes).toEqual([]);
  });

  it('never lists another tenant or a sibling leaf, and refuses a cross-leaf request', async () => {
    const s = makeStore();
    s.linkages.push(
      {
        id: '00000000-0000-4000-8000-000000000201',
        tenant_id: OTHER_TENANT,
        organization_id: LEAF,
        kind: 'person_account',
        scope_kind: 'LEAF',
        left_ref: STAFF_A,
        right_ref: STAFF_B,
        created_at: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000202',
        tenant_id: TENANT,
        organization_id: SIBLING_LEAF,
        kind: 'person_account',
        scope_kind: 'LEAF',
        left_ref: STAFF_A,
        right_ref: STAFF_B,
        created_at: null,
      },
    );
    const page = await s.review.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
    });
    expect(page.data).toEqual([]);
    const where = s.tx.hr_linkages.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.AND).toEqual([
      { organization_id: LEAF },
      { organization_id: { in: [LEAF] } },
    ]);
    await expect(
      s.review.listLinkages(TENANT, leafScope, {
        organization_id: SIBLING_LEAF,
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(s.tx.hr_linkages.findMany).toHaveBeenCalledTimes(1);
  });

  it('keyset-pages recorded links at most 100 per page', async () => {
    const s = makeStore();
    for (let i = 0; i < 3; i += 1) {
      s.linkages.push({
        id: `00000000-0000-4000-8000-00000000030${i}`,
        tenant_id: TENANT,
        organization_id: LEAF,
        kind: 'person_employment',
        scope_kind: 'LEAF',
        left_ref: STAFF_A,
        right_ref: EMP,
        created_at: null,
      });
    }
    const first = await s.review.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
      limit: 2,
    });
    expect(first.data).toHaveLength(2);
    expect(first.meta).toMatchObject({
      hasMore: true,
      nextCursor: '00000000-0000-4000-8000-000000000301',
    });
    const second = await s.review.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
      limit: 2,
      cursor: first.meta.nextCursor ?? undefined,
    });
    expect(second.data.map((r) => r.id)).toEqual([
      '00000000-0000-4000-8000-000000000302',
    ]);
    await s.review.listLinkages(TENANT, leafScope, {
      organization_id: LEAF,
      limit: 500,
    });
    expect(s.tx.hr_linkages.findMany.mock.calls[2][0].take).toBe(101);
  });
});
