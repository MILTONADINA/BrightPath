import { PayloadTooLargeException } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';
import { IdentityGuardianSelfViewPageDto } from './dto/identity-guardian-self-view.dto';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  LIVE_SET_MAX_ROWS,
} from './learner-relationship-live-set.helper';
import { readGuardianSelfView } from './learner-relationship-self-view.helper';
import { LearnerRelationshipsSelfController } from './learner-relationships-self.controller';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { ParentsController } from '../parents/parents.controller';

/**
 * Feature 21 guardian/payer self-view (screen row "The live learner set and
 * purposes only"), FR-001 / FR-002 / FR-009 / FR-018
 * (BP-BLUEPRINT-0110-R01-AC-001) and R14 sibling-leaf isolation:
 * GET /relationships/me/learners takes no parent id, derives the party set
 * from the verified principal, and returns, per leaf school, the learners the
 * principal holds a LIVE relationship for with the admitted purposes, keyset
 * paginated (max 100). Every read carries tenant and school predicates.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const ORG_C = '11111111-1111-4111-8111-11111111111c';
const ME = '33333333-3333-4333-8333-333333333333';
const SOMEONE_ELSE = '33333333-3333-4333-8333-3333333333ee';
const MY_GUARDIAN = '44444444-4444-4444-8444-444444444444';
const L1 = '55555555-5555-4555-8555-555555555551';
const L2 = '55555555-5555-4555-8555-555555555552';
const L3 = '55555555-5555-4555-8555-555555555553';
const PAST = new Date(Date.now() - 86_400_000);

interface Rel {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
}

let seq = 0;
function rel(learner: string, org: string, over: Partial<Rel> = {}): Rel {
  seq += 1;
  return {
    id: `rel-${seq}`,
    tenant_id: T,
    organization_id: org,
    learner_id: learner,
    party_type: 'guardian',
    party_id: MY_GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

const STUDENTS = [
  { id: L1, tenant_id: T, organization_id: ORG_A, deleted_at: null },
  { id: L2, tenant_id: T, organization_id: ORG_B, deleted_at: null },
  { id: L3, tenant_id: T, organization_id: ORG_A, deleted_at: new Date() },
];

interface Where {
  tenant_id?: string;
  user_id?: string;
  deleted_at?: null;
  id?: { in?: string[] };
  organization_id?: { in?: string[] };
  state?: unknown;
}
type Args = { where?: Where };

function world(relationships: Rel[]) {
  return {
    organizations: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T
          ? [{ id: ORG_A }, { id: ORG_B }].filter(
              (o) => !where?.id?.in || where.id.in.includes(o.id),
            )
          : [],
      ),
    },
    guardians: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T && where?.user_id === ME
          ? [{ id: MY_GUARDIAN }]
          : [],
      ),
    },
    // Deliberately ignores `where`: the helper must re-check every predicate.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
    students: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        STUDENTS.filter(
          (s) =>
            s.tenant_id === where?.tenant_id &&
            where?.deleted_at === null &&
            s.deleted_at === null &&
            (where?.id?.in ?? []).includes(s.id) &&
            (where?.organization_id?.in ?? []).includes(s.organization_id),
        ).map((s) => ({ id: s.id, organization_id: s.organization_id })),
      ),
    },
  };
}

const tenantWide = {
  tenantId: T,
  actorUserId: ME,
  scope: { tenantWide: true, organizationIds: [] },
};
const ALL = [
  'guardian',
  'payer',
  'sponsor',
  'pickup',
  'emergency_contact',
] as const;
const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };

describe('FR-018 / FR-009 guardian self-view (live learner set and purposes)', () => {
  it('returns each live learner per leaf school with its live purposes, merging the principal and guardian parties', async () => {
    const p = world([
      rel(L1, ORG_A),
      rel(L1, ORG_A, {
        purpose: 'payer',
        party_type: 'principal',
        party_id: ME,
      }),
      rel(L2, ORG_B, { purpose: 'payer' }),
    ]);
    await expect(
      readGuardianSelfView(p, tenantWide, ALL, {}, ON),
    ).resolves.toEqual({
      items: [
        {
          learner_id: L1,
          organization_id: ORG_A,
          purposes: ['guardian', 'payer'],
        },
        { learner_id: L2, organization_id: ORG_B, purposes: ['payer'] },
      ],
      next_cursor: null,
      complete: true,
    });
  });

  it.each([
    ['revoked', { state: 'revoked' }],
    ['disputed', { state: 'disputed' }],
    ['superseded', { state: 'superseded' }],
    ['expired', { effective_from: new Date(0), effective_to: PAST }],
    [
      'not yet effective',
      { effective_from: new Date(Date.now() + 86_400_000) },
    ],
    ['cross-tenant', { tenant_id: OTHER_T }],
    [
      "another principal's",
      { party_type: 'principal', party_id: SOMEONE_ELSE },
    ],
    ['unknown purpose', { purpose: 'owner' }],
  ])('a %s relationship lists nothing', async (_l, over) => {
    const p = world([rel(L1, ORG_A, over as Partial<Rel>)]);
    const page = await readGuardianSelfView(p, tenantWide, ALL, {}, ON);
    expect(page.items).toEqual([]);
    expect(page.complete).toBe(true);
  });

  it('AS-BA-AC13 names the learner to a guardian only, never to a payer', async () => {
    const p = world([rel(L1, ORG_A), rel(L2, ORG_B, { purpose: 'payer' })]);
    p.students.findMany.mockResolvedValue([
      { id: L1, organization_id: ORG_A, first_name: 'Proof', last_name: 'One' },
      { id: L2, organization_id: ORG_B, first_name: 'Proof', last_name: 'Two' },
    ] as never);
    const page = await readGuardianSelfView(p, tenantWide, ALL, {}, ON);
    expect(page.items.map((i) => i.learner_name)).toEqual([
      'Proof One',
      undefined,
    ]);
  });

  it('cross-school: a relationship at a school outside the caller scope lists nothing', async () => {
    const p = world([rel(L1, ORG_A), rel(L2, ORG_B)]);
    const page = await readGuardianSelfView(
      p,
      { ...tenantWide, scope: { tenantWide: false, organizationIds: [ORG_A] } },
      ALL,
      {},
      ON,
    );
    expect(page.items.map((i) => i.learner_id)).toEqual([L1]);
  });

  it('cross-school: a sibling-leaf relationship for a learner of another school lists nothing', async () => {
    // L1 studies at school A; a relationship filed at school B grants nothing.
    const p = world([rel(L1, ORG_B)]);
    expect(
      (await readGuardianSelfView(p, tenantWide, ALL, {}, ON)).items,
    ).toEqual([]);
  });

  it('a school id from another tenant in the role scope is never read', async () => {
    const p = world([rel(L1, ORG_C)]);
    const page = await readGuardianSelfView(
      p,
      { ...tenantWide, scope: { tenantWide: false, organizationIds: [ORG_C] } },
      ALL,
      {},
      ON,
    );
    expect(page.items).toEqual([]);
    expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('no-purpose: purposes the release profile does not admit are neither listed nor counted', async () => {
    const p = world([
      rel(L1, ORG_A),
      rel(L1, ORG_A, { purpose: 'pickup' }),
      rel(L2, ORG_B, { purpose: 'emergency_contact' }),
    ]);
    const page = await readGuardianSelfView(
      p,
      tenantWide,
      ['guardian'],
      {},
      ON,
    );
    expect(page.items).toEqual([
      { learner_id: L1, organization_id: ORG_A, purposes: ['guardian'] },
    ]);
  });

  it('no admitted purpose at all answers an empty page without a relationship read', async () => {
    const p = world([rel(L1, ORG_A)]);
    const page = await readGuardianSelfView(p, tenantWide, [], {}, ON);
    expect(page).toEqual({ items: [], next_cursor: null, complete: true });
    expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('a soft-deleted learner is not listed', async () => {
    const p = world([rel(L3, ORG_A)]);
    expect(
      (await readGuardianSelfView(p, tenantWide, ALL, {}, ON)).items,
    ).toEqual([]);
  });

  it('every query carries the tenant and school predicates', async () => {
    const p = world([rel(L1, ORG_A)]);
    await readGuardianSelfView(p, tenantWide, ALL, {}, ON);
    const orgWhere = p.organizations.findMany.mock.calls[0][0]?.where;
    expect(orgWhere.tenant_id).toBe(T);
    const relWhere = (
      p.learner_relationships.findMany.mock.calls[0] as unknown as [Args]
    )[0].where;
    expect(relWhere.tenant_id).toBe(T);
    expect(relWhere.organization_id).toEqual({ in: [ORG_A, ORG_B] });
    expect(relWhere.state).toEqual({ in: ['active', 'narrowed'] });
    const studentWhere = p.students.findMany.mock.calls[0][0]?.where;
    expect(studentWhere).toMatchObject({
      tenant_id: T,
      organization_id: { in: [ORG_A] },
      deleted_at: null,
    });
    expect(p.guardians.findMany.mock.calls[0][0]?.where).toMatchObject({
      tenant_id: T,
      user_id: ME,
    });
  });

  it('pages by keyset, at most 100 per page, with declared completeness', async () => {
    const p = world([rel(L1, ORG_A), rel(L2, ORG_B)]);
    const first = await readGuardianSelfView(
      p,
      tenantWide,
      ALL,
      { limit: 1 },
      ON,
    );
    expect(first.items.map((i) => i.learner_id)).toEqual([L1]);
    expect(first.complete).toBe(false);
    expect(first.next_cursor).toBe(`${ORG_A}_${L1}`);
    const second = await readGuardianSelfView(
      p,
      tenantWide,
      ALL,
      { limit: 1, cursor: first.next_cursor ?? undefined },
      ON,
    );
    expect(second.items.map((i) => i.learner_id)).toEqual([L2]);
    expect(second.complete).toBe(true);
    expect(second.next_cursor).toBeNull();
    const many = await readGuardianSelfView(
      p,
      tenantWide,
      ALL,
      { limit: 5000 },
      ON,
    );
    expect(many.items).toHaveLength(2);
  });

  it('fails closed above the live-set ceiling rather than answer a truncated set', async () => {
    const rows = Array.from({ length: LIVE_SET_MAX_ROWS + 1 }, () =>
      rel(L1, ORG_A),
    );
    await expect(
      readGuardianSelfView(world(rows), tenantWide, ALL, {}, ON),
    ).rejects.toThrow(PayloadTooLargeException);
  });

  it('flag OFF: the operation is disabled before any read', async () => {
    const p = world([rel(L1, ORG_A)]);
    await expect(
      readGuardianSelfView(p, tenantWide, ALL, {}, {}),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(p.organizations.findMany).not.toHaveBeenCalled();
    expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
  });
});

describe('GET /relationships/me/learners controller contract', () => {
  const proto =
    LearnerRelationshipsSelfController.prototype as unknown as Record<
      string,
      object
    >;
  const handler = proto.myLearners;

  it('is a GET with no path parameter, PARENT role and a projected page response', () => {
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      'relationships/me/learners',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([UserRole.PARENT]);
    expect(Reflect.getMetadata(RESPONSE_DTO_KEY, handler)).toBe(
      IdentityGuardianSelfViewPageDto,
    );
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      LearnerRelationshipsSelfController,
      'myLearners',
    ) as Record<string, { data?: unknown }>;
    // Only @Query() (whole DTO) and @Req(); never a parent/guardian id.
    for (const [key, value] of Object.entries(args)) {
      expect(key.startsWith('5:')).toBe(false); // RouteParamtypes.PARAM
      expect(value.data).toBeUndefined();
    }
  });

  it('answers the release gate before any read and passes only admitted purposes', async () => {
    const prisma = world([rel(L1, ORG_A)]);
    const disabled = new LearnerRelationshipsSelfController(
      prisma as never,
      new RelationshipReleaseGate(),
    );
    const req = {
      user: { sub: ME, tenant_id: T },
      organizationScope: { tenantWide: true, organizationIds: [] },
    };
    await expect(disabled.myLearners({}, req as never)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();

    const gate = {
      any: jest.fn(),
      admittedPurposes: jest.fn(() => ['guardian']),
    } as unknown as RelationshipReleaseGate;
    const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    try {
      const prisma2 = world([
        rel(L1, ORG_A),
        rel(L1, ORG_A, { purpose: 'payer' }),
      ]);
      const c = new LearnerRelationshipsSelfController(prisma2 as never, gate);
      await expect(c.myLearners({}, req as never)).resolves.toEqual({
        items: [
          { learner_id: L1, organization_id: ORG_A, purposes: ['guardian'] },
        ],
        next_cursor: null,
        complete: true,
      });
    } finally {
      if (saved === undefined)
        delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
      else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
    }
  });

  it('the release gate admits no purpose by default', () => {
    expect(new RelationshipReleaseGate().admittedPurposes()).toEqual([]);
  });

  it('leaves the legacy /parents/:parentId routes untouched (not a self-view)', () => {
    const legacy = ParentsController.prototype as unknown as Record<
      string,
      object
    >;
    expect(Reflect.getMetadata(PATH_METADATA, legacy.getChildren)).toBe(
      ':parentId/children',
    );
  });
});
