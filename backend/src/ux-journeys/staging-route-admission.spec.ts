/**
 * Feature 41 FR-009d (BM-126): over the real GET /me/capabilities route and the
 * module's own adapter factories, a pending id is answered to the people its
 * guard admits.
 * Replaced: the database, authentication and the release inputs.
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
import { matches, Row } from '../staff/hire/hire-world.spec-helper';
import { PENDING_SCHOOL_ADMISSIONS } from '../auth/role-grants/pending-route-admissions';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  pendingPublishedTo,
  pendingVocabulary,
} from './route-admission-publication.helper';

jest.setTimeout(300_000);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const ADMIN = '30000000-0000-4000-8000-000000000001';
const TEACHER = '30000000-0000-4000-8000-000000000002';
const SIBLING_ADMIN = '30000000-0000-4000-8000-000000000003';
const PENDING = ['BP-EMPLOYMENT-HIRE-001', 'BP-NAMED-CAPABILITY-001'];
const MANIFEST = ['BP-GRANT-ISSUE-001', 'BP-ENROLMENT-CREATE-001'];

const staging: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: immutableSet(MANIFEST as never[]),
  cellOverrides: {},
  projection: buildProjectionAdmission(MANIFEST),
};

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

function database() {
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
    ]),
    access_duty_conflicts: table(),
    access_grant_revocations: table(),
    platform_grant_revocations: table(),
    organizations: table([school(SCHOOL), school(SIBLING)]),
    profiles: table([
      profile(ADMIN, SCHOOL),
      profile(TEACHER, SCHOOL),
      profile(SIBLING_ADMIN, SCHOOL),
    ]),
    // No role label row is seeded.
    user_roles: table(),
    tenants: table([{ id: TENANT, status: 'active', is_active: true }]),
    tenant_security_settings: table(),
    public_users: table(),
    user_sessions: table(),
    user_mfa: table(),
    $queryRaw: () =>
      Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]),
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

interface Asked {
  actorSub?: string;
}

async function answer(sub: string, asked: Asked = {}) {
  const module = await Test.createTestingModule({ imports: [UxJourneysModule] })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(database())
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue(staging)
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

const pendingOf = (ids: string[]) => ids.filter((id) => PENDING.includes(id));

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

describe('FR-009d every published id is one a catalogue row cites', () => {
  it.each(Object.entries(PENDING_SCHOOL_ADMISSIONS))(
    'FR-009d: a catalogued route cites the id published for %s',
    (_row, { id }) => {
      const cited = RELEASE_CATALOGUE_ENTRIES.map((e) => e.requirement_id);
      expect(cited).toContain(id);
    },
  );
});

describe('FR-009d the pending ids in the projection', () => {
  it('FR-009d: the school administrator is answered each of them', async () => {
    expect(pendingOf(await answered(ADMIN))).toEqual(PENDING);
  });

  it.each([
    ['a teacher', TEACHER],
    ["another school's administrator acting here", SIBLING_ADMIN],
  ])('FR-009d: %s is answered none', async (_who, sub) => {
    expect(pendingOf(await answered(sub))).toEqual([]);
  });

  it('FR-009d: an impersonated session is answered none', async () => {
    const ids = await answered(ADMIN, { actorSub: TEACHER });
    expect(pendingOf(ids)).toEqual([]);
  });

  it.each(RESTRICTED)(
    'FR-009d: a runtime whose marker is %s publishes none, by the route and by the publication itself',
    async (_why, marker) => {
      await under(marker, async () => {
        const response = await answer(ADMIN);
        expect(response.status).toBe(503);
        expect(pendingVocabulary()).toEqual([]);
        await expect(
          pendingPublishedTo(database() as never, TENANT, SCHOOL, ADMIN),
        ).resolves.toEqual([]);
      });
    },
  );
});
