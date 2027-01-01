/**
 * Feature 41 FR-009e (BM-126, BM-147): over the real GET /me/capabilities route
 * and the module's own adapter factories, an approve duty is answered to the
 * person the school named. Replaced: the database, authentication and the
 * release inputs.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { immutableSet } from '../identity/identity-requirement-gate';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import { buildProjectionAdmission } from '../release-authority/staging-projection-admission.helper';
import { UxJourneysModule } from '../ux-journeys/ux-journeys.module';
import { APPROVER_DUTY_FAMILIES } from '../auth/role-grants/pending-route-admissions';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  stagingDutiesOf,
  stagingDutyVocabulary,
} from './route-admission-publication.helper';

jest.setTimeout(300_000);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const ADMIN = '30000000-0000-4000-8000-000000000001';
const TEACHER = '30000000-0000-4000-8000-000000000002';
const SIBLING_ADMIN = '30000000-0000-4000-8000-000000000003';
const APPROVER = '30000000-0000-4000-8000-000000000004';
const DRAFTER = '30000000-0000-4000-8000-000000000005';
const ROW = 'BP-ENROLMENT-SECTION-LINK-001';
const DUTY = `${ROW}:APPROVE`;
const NOMINATION = 'school.named_approver.cohort_section_link';
const MANIFEST = ['BP-GRANT-ISSUE-001', 'BP-ENROLMENT-CREATE-001'];
const HOUR = 3_600_000;

const staging: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: immutableSet(MANIFEST as never[]),
  cellOverrides: {},
  projection: buildProjectionAdmission(MANIFEST),
};

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]].flat().every((c) => matches(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => matches(row, c));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition as Row).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'equals') return value === bound;
      if (operator === 'not') return value !== bound;
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as string) > (bound as string);
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

/** Prisma's array `equals` compares the values; the shared matcher does not. */
const meets = (row: Row, where: Row = {}) => {
  const { operations, ...rest } = where as {
    operations?: { equals: string[] };
  };
  if (!operations) return matches(row, where);
  const held = JSON.stringify(row.operations);
  return held === JSON.stringify(operations.equals) && matches(row, rest);
};

const table = (rows: Row[] = []) => {
  const found = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => meets(row, where)).slice(0, take);
  const first = (query?: { where?: Row }) =>
    Promise.resolve(found(query)[0] ?? null);
  return {
    findMany: (query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: first,
    findUnique: first,
  };
};

const grant = (principal_id: string, over: Row): Row => ({
  id: `grant-${principal_id}-${String(over.role)}-${String(over.organization_id ?? SCHOOL)}`,
  principal_id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

/** The school named APPROVER, at SCHOOL only, to publish section links. */
const nomination = (over: Row = {}): Row =>
  grant(APPROVER, {
    id: 'nomination-1',
    role: null,
    operations: [NOMINATION],
    ...over,
  });

interface World {
  /** The school the approver's session acts in. */
  approverAt?: string;
  nomination?: Row;
  revoked?: boolean;
  /** A duty the school forbids beside publishing, held by the approver. */
  conflicting?: boolean;
}

function database(world: World = {}) {
  const school = (id: string) => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    schools: { tenant_id: TENANT, is_active: true },
    parent_organization_id: null,
    organizations: null,
  });
  // Each person's session acts in the school its profile names.
  const profile = (id: string, organization_id: string) => ({
    id,
    tenant_id: TENANT,
    organization_id,
    status: 'active',
    archived_at: null,
    updated_at: new Date('2020-01-01T00:00:00Z'),
    must_change_password: false,
  });
  return {
    access_grants: table([
      grant(ADMIN, { role: 'school_administrator' }),
      grant(TEACHER, { role: 'teacher' }),
      // Administrator of the sibling school, a teacher where the session acts.
      grant(SIBLING_ADMIN, { role: 'teacher' }),
      grant(SIBLING_ADMIN, {
        role: 'school_administrator',
        organization_id: SIBLING,
      }),
      // A live staff grant at the session's school is the membership.
      grant(APPROVER, {
        role: 'teacher',
        organization_id: world.approverAt ?? SCHOOL,
      }),
      grant(DRAFTER, { role: 'teacher' }),
      nomination(world.nomination),
      ...(world.conflicting
        ? [grant(APPROVER, { id: 'held-2', role: null, operations: ['held'] })]
        : []),
    ]),
    access_duty_conflicts: table(
      world.conflicting
        ? [
            {
              tenant_id: TENANT,
              organization_id: SCHOOL,
              operation_a: NOMINATION,
              operation_b: 'held',
            },
          ]
        : [],
    ),
    access_grant_revocations: table(
      world.revoked
        ? [
            {
              tenant_id: TENANT,
              organization_id: SCHOOL,
              grant_id: 'nomination-1',
            },
          ]
        : [],
    ),
    platform_grant_revocations: table(),
    organizations: table([school(SCHOOL), school(SIBLING)]),
    profiles: table([
      profile(ADMIN, SCHOOL),
      profile(TEACHER, SCHOOL),
      profile(SIBLING_ADMIN, SCHOOL),
      profile(APPROVER, world.approverAt ?? SCHOOL),
      profile(DRAFTER, SCHOOL),
    ]),
    // Membership is the live staff grant above; no role label row is seeded.
    user_roles: table(),
    tenants: table([{ id: TENANT, status: 'active', is_active: true }]),
    tenant_security_settings: table(),
    public_users: table(),
    user_sessions: table(),
    user_mfa: table(),
    tenant_owner_records: table(),
    // A tagged template naming access_duty_ is a published duty-rule read:
    // none is published here.
    $queryRaw: (query?: unknown) =>
      Promise.resolve(
        Array.isArray(query) && query.join('').includes('access_duty_')
          ? []
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
  };
}

let app: INestApplication | undefined;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(async () => {
  await app?.close();
  app = undefined;
});
afterAll(() => jest.restoreAllMocks());

/** Signed profiles of this deployment: the rows listed, by school. */
const signed = (atSchool: string[], atSibling?: string[]) => ({
  installed: () => true,
  admittedProfiles: () =>
    Promise.resolve({
      ok: true,
      profiles: [
        [SCHOOL, atSchool],
        [SIBLING, atSibling],
      ].flatMap(([school, requirements]) =>
        requirements
          ? [
              {
                surface: 'PORTAL',
                requirements,
                scope: { kind: 'SCHOOL', leaf_school_id: school },
              },
            ]
          : [],
      ),
    }),
});

interface Asked extends World {
  actorSub?: string;
  reader?: object;
  admission?: ReleaseAdmissionSet;
}

async function answer(sub: string, asked: Asked = {}) {
  const module = await Test.createTestingModule({ imports: [UxJourneysModule] })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(database(asked))
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue(asked.reader ?? { installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue(asked.admission ?? staging)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub,
          tenant_id: TENANT,
          actorSub: asked.actorSub,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  await app.init();
  return request(app.getHttpServer() as Parameters<typeof request>[0]).get(
    '/me/capabilities?surface=portal&limit=100',
  );
}

async function answered(sub: string, asked: Asked = {}): Promise<string[]> {
  const response = await answer(sub, asked);
  expect(response.status).toBe(200);
  return (response.body as { items: { operation_id: string }[] }).items.map(
    (item) => item.operation_id,
  );
}

async function under(marker: string | undefined, run: () => Promise<void>) {
  const before = process.env.NODE_ENV;
  if (marker === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = marker;
  try {
    await run();
  } finally {
    process.env.NODE_ENV = before;
  }
}

const RESTRICTED = [
  ['release-restricted', 'production'],
  ['unknown', 'preview-box'],
  ['absent', undefined],
] as const;

describe('FR-009e the pending id of a family is the one its route cites', () => {
  it.each(Object.entries(APPROVER_DUTY_FAMILIES))(
    'FR-009e: the approving rows of %s cite the id published for it',
    (_family, { id, operation }) => {
      const cited = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.catalogue_operation_id === operation,
      ).map((e) => e.requirement_id);
      // The route and its catalogue row are on this tree: strict.
      expect(cited).toEqual([id]);
    },
  );
});

describe('FR-009e the approve duty of a named approver', () => {
  it('FR-009e: the person the school named is answered it at that school', async () => {
    await expect(answered(APPROVER)).resolves.toContain(DUTY);
  });

  it.each([
    ['at the other school, where nobody named them', { approverAt: SIBLING }],
    [
      'once the nomination has ended',
      { nomination: { effective_to: new Date(Date.now() - HOUR) } },
    ],
    ['once the nomination is withdrawn', { revoked: true }],
    [
      'before the nomination begins',
      { nomination: { effective_from: new Date(Date.now() + HOUR) } },
    ],
    ['in an impersonated session', { actorSub: ADMIN }],
    [
      'while they hold a duty the school forbids beside it',
      { conflicting: true },
    ],
  ])('FR-009e: they are not answered it %s', async (_when, asked: Asked) => {
    await expect(answered(APPROVER, asked)).resolves.not.toContain(DUTY);
  });

  it.each([
    ['the drafter the school did not name', DRAFTER],
    ['the school administrator', ADMIN],
  ])('FR-009e: %s is not answered it', async (_who, sub) => {
    await expect(answered(sub)).resolves.not.toContain(DUTY);
  });

  it('FR-009e: under a signed profile the named person is answered it where the row is listed', async () => {
    const reader = signed([ROW]);
    await expect(answered(APPROVER, { reader })).resolves.toContain(DUTY);
  });

  it('FR-009e: under signed profiles a row listed only for another school gives nothing here', async () => {
    const reader = signed(['BP-GRANT-ISSUE-001'], [ROW]);
    await expect(answered(APPROVER, { reader })).resolves.not.toContain(DUTY);
  });
  it.each(RESTRICTED)(
    'FR-009e: a staging runtime whose marker is %s publishes no duty',
    async (_why, marker) => {
      await under(marker, async () => {
        expect(stagingDutyVocabulary()).toEqual([]);
        await expect(
          stagingDutiesOf(database() as never, TENANT, SCHOOL, APPROVER),
        ).resolves.toEqual([]);
      });
    },
  );
});

/** The research approval screens' ways in (J011, J015). */
const RESEARCH_DUTIES = [
  [
    'university.research_ethics_approval',
    'university.research_ethics_approval.record:APPROVE',
  ],
  [
    'university.research_data_grant_issue',
    'university.research_data_grant.issue:APPROVE',
  ],
  [
    'university.research_supervisor_assignment',
    'university.research_supervisor_assignment.record:APPROVE',
  ],
  [
    'university.research_examiner_appointment',
    'university.research_examiner_appointment.record:APPROVE',
  ],
  [
    'university.research_result_issue',
    'university.research_result.issue:APPROVE',
  ],
] as const;

describe('FR-009e the research approver families', () => {
  const named = (family: string) => ({
    operations: [`school.named_approver.${family}`],
  });

  it.each(RESEARCH_DUTIES)(
    'FR-009e: the person named for %s is answered its duty, and only theirs',
    async (family, duty) => {
      const ids = await answered(APPROVER, { nomination: named(family) });
      expect(ids).toContain(duty);
      for (const [other, theirs] of RESEARCH_DUTIES)
        if (other !== family) expect(ids).not.toContain(theirs);
    },
  );

  it.each(RESEARCH_DUTIES)(
    'FR-009e: %s answers nothing without the nomination, at a sibling school or in a support session',
    async (family, duty) => {
      const nomination = named(family);
      await expect(answered(APPROVER)).resolves.not.toContain(duty);
      await app?.close();
      await expect(
        answered(APPROVER, { nomination, approverAt: SIBLING }),
      ).resolves.not.toContain(duty);
      await app?.close();
      await expect(
        answered(APPROVER, { nomination, actorSub: ADMIN }),
      ).resolves.not.toContain(duty);
    },
  );
});
