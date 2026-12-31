/**
 * Feature 41 FR-009a / AS-UX9a: GET /me/capabilities answers the named school
 * capabilities held at the acting school, through the module's own adapter
 * factories. Replaced: the database, authentication, the release inputs (the
 * staging admission set or the profile reader) and the catalogue.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TENANT_OWNER_OPERATION_IDS } from '../auth/role-grants/tenant-owner-operations.catalogue';
import { AUTHORITY_SOURCES } from '../common/capabilities/authority-sources.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { UxJourneysModule } from './ux-journeys.module';

const mockCatalogue: Record<
  string,
  { spec: string; mfa: string; requirement?: string }
> = {};

// A getter: the module is required before the const above is set.
jest.mock('../auth/role-grants/school-capability.catalogue', () => ({
  get SCHOOL_CAPABILITIES() {
    return mockCatalogue;
  },
  isSchoolCapability: (id: string) =>
    Object.prototype.hasOwnProperty.call(mockCatalogue, id),
}));
jest.setTimeout(300_000);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const PERSON = '30000000-0000-4000-8000-000000000001';
const NAMED = 'department.read';
const STEPPED = 'tertiary.award.record';
const PAST = new Date('2020-01-01T00:00:00Z');
/** A list A id of the school-role catalogue, so a staging manifest is loaded. */
const LIST_A = 'BP-REPORT-VIEW-001';

type Row = Record<string, unknown>;

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]]
        .flat()
        .every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt') return (value as Date) > (bound as Date);
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });

const table = (rows: Row[] = []) => {
  const found = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  const first = (query?: { where?: Row }) =>
    Promise.resolve(found(query)[0] ?? null);
  return {
    rows,
    findMany: (query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: first,
    findUnique: first,
  };
};

const grant = (overrides: Row = {}): Row => ({
  id: `grant-${Math.random()}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [NAMED],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: PAST,
  effective_to: null,
  ...overrides,
});

/** The person is staff of both schools; the session acts at `acting`. */
function database(grants: Row[], acting = SCHOOL, owners: Row[] = []) {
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
  const staff = [SCHOOL, SIBLING].map((organization_id) =>
    grant({ organization_id, role: 'teacher', operations: [] }),
  );
  const tables = {
    access_grants: table([...staff, ...grants]),
    access_grant_revocations: table(),
    platform_grant_revocations: table(),
    organizations: table([school(SCHOOL), school(SIBLING)]),
    profiles: table([
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: acting,
        status: 'active',
        archived_at: null,
      },
    ]),
    user_roles: table([
      {
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: acting,
        role: 'teacher',
      },
    ]),
    tenants: table([{ id: TENANT, status: 'active', is_active: true }]),
    tenant_security_settings: table(),
    public_users: table(),
    user_sessions: table(),
    user_mfa: table(),
    tenant_owner_records: table(owners),
    $queryRaw: () => Promise.resolve([]),
  };
  return tables;
}

interface Run {
  grants?: Row[];
  acting?: string;
  /** Requirement ids the verified profile of SCHOOL lists; absent: staging. */
  profile?: string[];
  user?: Row;
  owners?: Row[];
}

describe('FR-009a named capabilities in the projection', () => {
  let app: INestApplication | undefined;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    for (const id of Object.keys(mockCatalogue)) delete mockCatalogue[id];
    mockCatalogue[NAMED] = { spec: 'test', mfa: 'NONE' };
    mockCatalogue[STEPPED] = { spec: 'test', mfa: 'REQUIRED' };
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const answered = async (run: Run = {}) => {
    const db = database(run.grants ?? [grant()], run.acting, run.owners);
    const reader = {
      installed: () => run.profile !== undefined,
      admittedProfiles: () =>
        Promise.resolve({
          ok: true,
          profiles: [
            {
              surface: 'PORTAL',
              requirements: run.profile ?? [],
              scope: { kind: 'SCHOOL', leaf_school_id: SCHOOL },
            },
          ],
        }),
      publicationOpens: () => Promise.resolve([]),
    };
    const module = await Test.createTestingModule({
      imports: [UxJourneysModule],
    })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideProvider(ReleaseAuthorityProfileReader)
      .useValue(reader)
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue({ projection: new Set([LIST_A]) })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: PERSON,
            tenant_id: TENANT,
            ...run.user,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get('/me/capabilities?surface=portal');
    expect(response.status).toBe(200);
    return (response.body as { items: { operation_id: string }[] }).items.map(
      (item) => item.operation_id,
    );
  };

  it('AS-UX9a-1 answers a named grant at the acting school', async () => {
    await expect(answered()).resolves.toEqual([NAMED]);
  });

  it('AS-UX9a-1 answers one that needs a second factor too', async () => {
    const grants = [grant({ operations: [STEPPED] })];
    await expect(answered({ grants })).resolves.toEqual([STEPPED]);
  });

  it.each([
    ['the session acting at a sibling school', { acting: SIBLING }],
    ['no named grant', { grants: [] }],
    [
      'an administrator without a named grant',
      { grants: [grant({ role: 'school_administrator', operations: [] })] },
    ],
    ['an ended grant', { grants: [grant({ effective_to: PAST })] }],
    ['an impersonated session', { user: { actorSub: 'someone-else' } }],
  ] as [string, Run][])('AS-UX9a-1 answers none with %s', async (_c, run) => {
    await expect(answered(run)).resolves.not.toContain(NAMED);
  });

  it('AS-UX9a-1 the empty catalogue answers none', async () => {
    for (const id of Object.keys(mockCatalogue)) delete mockCatalogue[id];
    await expect(answered()).resolves.toEqual([]);
  });

  it('AS-UX9a-2 release: a row with no requirement is not answered', async () => {
    await expect(
      answered({ profile: ['BP-ACADEMIC-LEVEL-001', NAMED] }),
    ).resolves.not.toContain(NAMED);
  });

  it('AS-UX9a-2 release: answered through its requirement in the profile', async () => {
    mockCatalogue[NAMED] = {
      spec: 'test',
      mfa: 'NONE',
      requirement: 'BP-ACADEMIC-LEVEL-001',
    };
    await expect(
      answered({ profile: ['BP-ACADEMIC-LEVEL-001'] }),
    ).resolves.toEqual([NAMED]);
    await expect(
      answered({ profile: ['BP-ACADEMIC-SUBJECT-001'] }),
    ).resolves.toEqual([]);
  });

  const ownerRecord = (overrides: Row = {}): Row => ({
    tenant_id: TENANT,
    owner_person_id: PERSON,
    recorded_at: PAST,
    ended_at: null,
    ...overrides,
  });
  const OWNER_IDS = [
    'school.archive',
    'school.create',
    'school.move',
    'school.rename',
    'staff.school.transfer',
    'tenant.cancel',
    'tenant.domain.claim',
    'tenant.lifecycle.read',
    'tenant.slug.claim',
  ];

  it('AS-UX9d-1 the closed owner list is exactly what the owner guard checks', () => {
    const guarded = Object.entries(AUTHORITY_SOURCES)
      .filter(
        ([id, e]) => e.holder === 'TENANT_OWNER' && id !== 'tenant.delete',
      )
      .map(([id]) => id);
    expect([...TENANT_OWNER_OPERATION_IDS].sort()).toEqual(guarded.sort());
    expect(TENANT_OWNER_OPERATION_IDS).toEqual(OWNER_IDS);
  });

  it('AS-UX9d-1 answers the recorded owner the owner operations', async () => {
    await expect(
      answered({ grants: [], owners: [ownerRecord()] }),
    ).resolves.toEqual(OWNER_IDS);
  });

  it.each([
    [
      'an administrator who is not the owner',
      { grants: [grant({ role: 'school_administrator', operations: [] })] },
    ],
    [
      'another person on record',
      { owners: [ownerRecord({ owner_person_id: 'someone-else' })] },
    ],
    [
      "another tenant's record",
      { owners: [ownerRecord({ tenant_id: 'another-tenant' })] },
    ],
    ['an ended record', { owners: [ownerRecord({ ended_at: PAST })] }],
    [
      'an impersonated session of the owner',
      { owners: [ownerRecord()], user: { actorSub: 'someone-else' } },
    ],
  ] as [string, Run][])(
    'AS-UX9d-1 answers no owner operation with %s',
    async (_c, run) => {
      const ids = await answered(run);
      expect(ids.filter((id) => OWNER_IDS.includes(id))).toEqual([]);
    },
  );

  it('AS-UX9d-2 release: the recorded owner is answered none', async () => {
    const ids = await answered({
      owners: [ownerRecord()],
      profile: ['BP-ACADEMIC-LEVEL-001', 'school.rename'],
    });
    expect(ids.filter((id) => OWNER_IDS.includes(id))).toEqual([]);
  });

  it('AS-SC7 only the projection adapters use the display form', () => {
    const root = resolve(__dirname, '..');
    const users: string[] = [];
    const walk = (folder: string) => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const path = join(folder, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (
          entry.name.endsWith('.ts') &&
          !/\.(spec|test|spec-helper)\.ts$/.test(entry.name) &&
          /\bcapabilitiesVisibleAt\b/.test(readFileSync(path, 'utf8'))
        )
          users.push(relative(root, path));
      }
    };
    walk(root);
    expect(users.sort()).toEqual([
      'auth/role-grants/school-capability-holding.helper.ts',
      'ux-journeys/staging-release-catalogue.adapter.ts',
      'ux-journeys/verified-release-catalogue.adapter.ts',
    ]);
  });
});
