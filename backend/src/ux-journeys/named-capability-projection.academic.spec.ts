/**
 * J115 and J168: GET /me/capabilities answers the two named school ids the
 * academic menu entries are bound to, from the real school catalogue, to the
 * holder of the stored grant at the acting school and to nobody else.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { UxJourneysModule } from './ux-journeys.module';

jest.setTimeout(300_000);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const PERSON = '30000000-0000-4000-8000-000000000001';
const NAMED = 'duty_rules.school.draft';
const SUBJECT = 'academic.subject.write';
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

describe('J115 and J168 named ids in the projection', () => {
  let app: INestApplication | undefined;
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const answered = async (grants: Row[]) => {
    const module = await Test.createTestingModule({
      imports: [UxJourneysModule],
    })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(database(grants))
      .overrideProvider(ReleaseAuthorityProfileReader)
      .useValue({
        installed: () => false,
        publicationOpens: () => Promise.resolve([]),
      })
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue({ projection: new Set([LIST_A]) })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: PERSON,
            tenant_id: TENANT,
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

  it.each([NAMED, SUBJECT])('answers %s to its holder', async (id) => {
    await expect(answered([grant({ operations: [id] })])).resolves.toContain(
      id,
    );
  });

  it.each([
    ['holds nothing', []],
    [
      'holds them at another school',
      [grant({ organization_id: SIBLING, operations: [NAMED, SUBJECT] })],
    ],
  ])('answers neither when the person %s', async (_why, grants: Row[]) => {
    const ids = await answered(grants);
    expect(ids).not.toContain(NAMED);
    expect(ids).not.toContain(SUBJECT);
  });
});
