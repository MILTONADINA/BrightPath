import { ForbiddenException, PayloadTooLargeException } from '@nestjs/common';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../common/testing/feature-route-dto-census.spec-helper';
import {
  keysetTable,
  listHandlers,
  proveListPaging,
  seededId,
  vocabularyFindings,
  type ListDriver,
  type PageView,
} from '../common/testing/feature-list-proof.spec-helper';
import {
  ADMIN,
  grantStoreFake,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  GLOBAL_CRITERIA,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import { IdentityModule } from './identity.module';
import { GuardianReviewService } from './guardian-review.service';
import { IdentityAccountService } from './identity-account.service';
import { PAYER_ITEMS_MAX } from './learner-relationship-payer-items.helper';
import { readPayerSelfObligations } from './learner-relationship-payer-self.helper';
import { readGuardianSelfView } from './learner-relationship-self-view.helper';
import { listLearnerRelationships } from './learner-relationship-read.helper';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  LIVE_SET_MAX_ROWS,
} from './learner-relationship-live-set.helper';
import { IdentityLearnerRelationshipListQueryDto } from './dto/identity-learner-relationship.dto';
import { IdentityGuardianSelfViewQueryDto } from './dto/identity-guardian-self-view.dto';
import { IdentityPayerObligationQueryDto } from './dto/identity-payer-obligations.dto';

/**
 * Feature 21 FR-002 (BP-GLOBAL-AC-002) over the LIVE route metadata of every
 * controller IdentityModule registers: every input is a bounded
 * class-validator DTO or a piped id, the strict pipe refuses an unknown field
 * of every reachable DTO before any handler without echoing it, every
 * enumerated input is a closed IsIn/IsEnum vocabulary the real pipe enforces,
 * and every list route is DRIVEN through its real service or query helper over
 * cap+1 rows: GET identity/contexts, the learner relationship list, the
 * guardian self-view and the payer obligation page each return at most 100
 * with completeness truthful at 99, 100 and 101 rows.
 */
const T = '00000000-0000-4000-8000-0000000000a1';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ME = '33333333-3333-4333-8333-333333333333';
const MY_GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555551';
const PAST = new Date('2026-01-01T00:00:00.000Z');
const NOW = new Date('2026-11-22T12:00:00.000Z');
const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
const ctx = {
  tenantId: T,
  actorUserId: ME,
  scope: { tenantWide: true, organizationIds: [] },
};

const asString = (c: string | number | undefined) =>
  typeof c === 'string' ? c : undefined;
const pageView = (
  ids: Array<string | number>,
  page: { next_cursor: string | null; complete: boolean },
  takes: number[],
): PageView => {
  expect(page.complete).toBe(page.next_cursor === null);
  return { ids, hasMore: !page.complete, nextCursor: page.next_cursor, takes };
};

const REQUIREMENT: IdentityRequirementId = 'BP-ACCOUNT-MULTITENANT-001';
function admitting(): ReleaseAdmissionSet {
  return {
    ...EMPTY_RELEASE_ADMISSION,
    admitted: new Set<IdentityRequirementId>([REQUIREMENT]),
    cellOverrides: {
      [REQUIREMENT]: Object.fromEntries(
        GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
      ),
    },
  };
}
const request = (user: Record<string, unknown>) => ({ user }) as never;

function contextService(schools: number, tenantWide = false) {
  const labels = Array.from({ length: schools }, (_, i) => ({
    user_id: ADMIN,
    tenant_id: TENANT_A,
    role: 'admin',
    organization_id: seededId(i),
  }));
  // A label row of another tenant is never read into this tenant's list.
  labels.push({
    user_id: ADMIN,
    tenant_id: TENANT_B,
    role: 'admin',
    organization_id: seededId(9999),
  });
  if (tenantWide)
    labels.push({
      user_id: ADMIN,
      tenant_id: TENANT_A,
      role: 'admin',
      organization_id: null as never,
    });
  const db = Object.assign(grantStoreFake(), {
    user_roles: table(labels, []),
  });
  return new IdentityAccountService(db as never, admitting());
}
const asAdmin = request({ sub: ADMIN, tenant_id: TENANT_A });

const contexts: ListDriver = async (total, limit, cursor) => {
  const page = await contextService(total).listContexts(asAdmin, {
    limit,
    cursor: asString(cursor),
  });
  // The role rows are one authorization read (distinct role x school), so the
  // page is cut from the derived set rather than from a paged store read.
  return pageView(
    page.items.map((c) => c.organization_id as string),
    page as never,
    [],
  );
};

const relationships: ListDriver = async (total, limit, cursor) => {
  const rows = Array.from({ length: total }, (_, i) => ({
    id: seededId(i),
    organization_id: ORG_A,
    learner_id: LEARNER,
    party_type: 'guardian',
    party_id: MY_GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    version: 1,
    created_at: PAST,
  }));
  const keyset = keysetTable(rows, 'id');
  const reader = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, organization_id: ORG_A }),
    },
    learner_relationships: { findMany: keyset.findMany },
  };
  const page = await listLearnerRelationships(
    reader as never,
    ctx,
    LEARNER,
    Object.assign(new IdentityLearnerRelationshipListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return pageView(
    page.items.map((r) => r.id),
    page,
    keyset.takes,
  );
};

function selfViewReader(total: number) {
  const rels = Array.from({ length: total }, (_, i) => ({
    id: `rel-${i}`,
    tenant_id: T,
    organization_id: ORG_A,
    learner_id: seededId(i),
    party_type: 'guardian',
    party_id: MY_GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
  }));
  return {
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: ORG_A }]) },
    guardians: { findMany: jest.fn().mockResolvedValue([{ id: MY_GUARDIAN }]) },
    // Ignores `where`: the helper re-checks every predicate in memory.
    learner_relationships: { findMany: jest.fn().mockResolvedValue(rels) },
    students: {
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          rels
            .filter((r) => where.id.in.includes(r.learner_id))
            .map((r) => ({ id: r.learner_id, organization_id: ORG_A })),
        ),
      ),
    },
  };
}

const selfView: ListDriver = async (total, limit, cursor) => {
  const page = await readGuardianSelfView(
    selfViewReader(total) as never,
    ctx,
    ['guardian'],
    Object.assign(new IdentityGuardianSelfViewQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
    ON,
    NOW,
  );
  // The live set is read under its own ceiling (asserted below), then cut.
  return pageView(
    page.items.map((i) => `${i.organization_id}_${i.learner_id}`),
    page,
    [],
  );
};

const obligations: ListDriver = async (total, _limit, cursor) => {
  const invoices = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      invoice_number: `INV-${i}`,
      student_id: LEARNER,
      organization_id: ORG_A,
      currency: 'KES',
      total_amount: '1500.00',
      amount_paid: '500.00',
      balance: '1000.00',
      due_date: NOW,
      status: 'pending',
      deleted_at: null,
    })),
    'id',
  );
  const payerRelationship = {
    tenant_id: T,
    organization_id: ORG_A,
    learner_id: LEARNER,
    party_type: 'principal',
    party_id: ME,
    purpose: 'payer',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
  };
  const reader = {
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: ORG_A }]) },
    guardians: { findMany: jest.fn().mockResolvedValue([]) },
    learner_relationships: {
      findMany: jest.fn().mockResolvedValue([payerRelationship]),
    },
    invoices: { findMany: invoices.findMany },
    students: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: LEARNER,
          organization_id: ORG_A,
          current_status: 'active',
          withdrawal_date: null,
          deleted_at: null,
        },
      ]),
    },
  };
  const page = await readPayerSelfObligations(
    reader as never,
    ctx,
    Object.assign(new IdentityPayerObligationQueryDto(), {
      cursor: asString(cursor),
    }),
    ON,
    NOW,
  );
  expect(page.refusals).toEqual([]);
  return pageView(
    page.items.map((i) => i.invoice_id),
    page,
    invoices.takes,
  );
};

/** `$queryRaw` double for a keyset on the last bound value but one. */
function rawKeyset(total: number, takes: number[]) {
  const ids = Array.from({ length: total }, (_, i) => seededId(i));
  return (sql: { values?: unknown[] }) => {
    // The clock read binds no value.
    if (!sql.values?.length)
      return Promise.resolve([
        { epoch_ms: NOW.getTime(), isolation: 'read committed' },
      ]);
    const take = sql.values[sql.values.length - 1] as number;
    const after = sql.values[sql.values.length - 2] as string;
    takes.push(take);
    const from = ids.indexOf(after) + 1;
    return Promise.resolve(
      ids.slice(from, from + take).map((id) => ({ id, learner: id })),
    );
  };
}

function guardianReviews(total: number, takes: number[]) {
  const tx = { $queryRaw: rawKeyset(total, takes) };
  return new GuardianReviewService(
    { ...tx, $transaction: (run: (t: unknown) => unknown) => run(tx) } as never,
    { requireNamedApproverInTransaction: () => Promise.resolve() } as never,
  );
}

const reviewCases: ListDriver = async (total, limit, cursor) => {
  const takes: number[] = [];
  const page = await guardianReviews(total, takes).list(
    { tenant: T, school: ORG_A, actor: ME },
    { limit, after: asString(cursor) },
  );
  return pageView(
    page.items.map((i) => (i as { case_id: string }).case_id),
    page,
    takes,
  );
};

const pausedAccess: ListDriver = async (total, limit, cursor) => {
  const takes: number[] = [];
  const page = await guardianReviews(total, takes).paused(T, ME, {
    limit,
    after: asString(cursor),
  });
  return pageView(
    page.items.map((i) => i.learner),
    page,
    takes,
  );
};

const DRIVEN: Record<string, ListDriver> = {
  'GuardianAccessPausedController.paused': pausedAccess,
  'GuardianReviewController.list': reviewCases,
  'IdentityAccountController.listContexts': contexts,
  'LearnerRelationshipsController.list': relationships,
  'LearnerRelationshipsSelfController.myLearners': selfView,
  'LearnerRelationshipsSelfController.myObligations': obligations,
};

jest.mock('../auth/role-grants/school-capability-holding.helper', () => ({
  isStaffMemberOfSchool: () => Promise.resolve(true),
}));

describe('feature 21 BP-GLOBAL-AC-002 FR-002 identity endpoint inputs', () => {
  it('feature 21 BP-GLOBAL-AC-002 FR-002: every identity endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, enumerated inputs are closed IsIn/IsEnum vocabularies refused out of vocabulary by the real pipe, and every list is driven through its real service: capped at 100 with truthful completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(IdentityModule);
    expect(controllers.length).toBe(11);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(27);
    expect(dtos.size).toBeGreaterThanOrEqual(20);
    // The payer obligation page takes no limit: its size is server-fixed at
    // 100 (proved below by driving it), so the census can only name it.
    expect(findings).toEqual([
      'GET LearnerRelationshipsSelfController.myObligations relationships/me/obligations: page size is fixed by the server',
    ]);
    expect(PAYER_ITEMS_MAX).toBe(100);

    // Every list handler of the module is driven; none is skipped silently.
    expect(listHandlers(controllers)).toEqual(Object.keys(DRIVEN).sort());
    for (const [name, drive] of Object.entries(DRIVEN))
      await proveListPaging(name, drive);

    // A principal-less caller is refused, and the same way with a page query.
    const noPrincipal = request({ tenant_id: TENANT_A });
    const refused = await contextService(3)
      .listContexts(noPrincipal)
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ForbiddenException);
    await expect(
      contextService(3).listContexts(noPrincipal, { limit: 1 }),
    ).rejects.toEqual(refused);
    // Another tenant's label rows never reach this tenant's pages.
    const ids = (
      await contextService(3).listContexts(asAdmin, { limit: 100 })
    ).items.map((c) => c.organization_id);
    expect(ids).toEqual([0, 1, 2].map(seededId));
    // The tenant-wide context leads the list and every school stays reachable
    // across pages even when a page holds only the tenant-wide entry.
    const reached: Array<string | null> = [];
    let cursor: string | undefined;
    for (let hop = 0; hop < 6; hop += 1) {
      const page = await contextService(150, true).listContexts(asAdmin, {
        limit: 50,
        cursor,
      });
      reached.push(...page.items.map((c) => c.organization_id));
      if (page.next_cursor === null) break;
      cursor = page.next_cursor;
    }
    expect(reached).toHaveLength(151);
    expect(reached[0]).toBeNull();
    expect(new Set(reached).size).toBe(151);

    // The guardian self-view reads its live set under a ceiling and fails
    // closed (never truncates silently) beyond it.
    await expect(
      readGuardianSelfView(
        selfViewReader(LIVE_SET_MAX_ROWS + 1) as never,
        ctx,
        ['guardian'],
        {},
        ON,
        NOW,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);

    // Every enumerated input is a closed vocabulary the real pipe enforces.
    const vocabulary = await vocabularyFindings(routes);
    expect(vocabulary.findings).toEqual([]);
    expect(vocabulary.probed).toEqual([
      'GuardianReviewDto.action',
      'GuardianReviewDto.party_type',
      'GuardianReviewDto.reason',
      'IdentityAccountStatusTransitionDto.to_status',
      'IdentityContactChangeStartDto.channel',
      'IdentityInvitationIssueDto.purpose',
      'IdentityLearnerRelationshipEstablishDto.party_type',
      'IdentityLearnerRelationshipEstablishDto.purpose',
      'IdentityLearnerRelationshipListQueryDto.purpose',
      'IdentityLearnerRelationshipTransitionDto.transition',
      'ReviewQueryDto.view',
    ]);
  });
});
