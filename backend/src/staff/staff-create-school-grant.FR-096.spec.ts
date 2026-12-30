import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffCoreService } from './staff-core.service';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import {
  type ActiveReleaseProfile,
  bindStaffV1ProfileSource,
} from './staff-v1-data-class.helper';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

// Real controller, RolesGuard, validation, services and grant readers. Only
// the session (SupabaseGuard), persistence, the identity provider and the seat
// counter are synthetic.
jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const SCHOOL = 'a0000000-0000-4000-8000-000000000001';
const SIBLING = 'a0000000-0000-4000-8000-000000000002';
const FOREIGN = 'a0000000-0000-4000-8000-000000000003';
const MISSING = 'a0000000-0000-4000-8000-000000000099';
const ACTOR = 'c0000000-0000-4000-8000-000000000001';
const INVITEE = 'c0000000-0000-4000-8000-000000000002';

type Grant = Row & { effective_from: Date; effective_to: Date | null };
const grant = (over: Partial<Grant> = {}): Grant => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  principal_id: ACTOR,
  scope_kind: 'SCHOOL',
  role: 'school_administrator',
  status: 'ACTIVE',
  effective_from: new Date('2026-01-01'),
  effective_to: null,
  ...over,
});

let grants: Grant[];
let revoked: string[];
let labels: Row[];
let impersonated: boolean;
let staffRows: Row[];

const orgs: Row[] = [SCHOOL, SIBLING, FOREIGN].map((id) => ({
  id,
  tenant_id: id === FOREIGN ? OTHER_TENANT : TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
}));
const oneOf = (filter: unknown, value: unknown) =>
  typeof filter === 'object' && filter !== null
    ? (filter as { in: unknown[] }).in.includes(value)
    : filter === undefined || filter === value;

const audit = {
  findMany: jest.fn().mockResolvedValue([]),
  findFirst: jest.fn().mockResolvedValue(null),
  create: jest.fn().mockResolvedValue({}),
  updateMany: jest.fn().mockResolvedValue({ count: 1 }),
};
const invite = jest.fn();
const supabase = {
  auth: {
    admin: {
      createUser: jest.fn(
        ({ email, user_metadata }: { email: string; user_metadata: Row }) =>
          Promise.resolve({
            data: {
              user: {
                id: INVITEE,
                email,
                created_at: new Date().toISOString(),
                user_metadata,
              },
            },
            error: null,
          }),
      ),
      inviteUserByEmail: invite,
    },
  },
};

function database() {
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const db = {
    ...reads,
    security_audit_events: audit,
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: {
      findMany: jest.fn(() => Promise.resolve(labels)),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    access_grants: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          grants.filter(
            (g) =>
              ['tenant_id', 'principal_id', 'scope_kind', 'status'].every(
                (key) => oneOf(where[key], g[key]),
              ) &&
              oneOf(where.role, g.role) &&
              g.effective_from <= new Date() &&
              (g.effective_to === null || g.effective_to > new Date()),
          ),
        ),
      ),
    },
    access_grant_revocations: {
      findMany: jest.fn(() =>
        Promise.resolve(revoked.map((grant_id) => ({ grant_id }))),
      ),
    },
    organizations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(orgs.find((row) => matches(row, where)) ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(orgs.filter((row) => matches(row, where))),
      ),
    },
    profiles: {
      // The caller has a live profile; the invited identity has none yet.
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        where.id === ACTOR
          ? reads.profiles.findUnique()
          : Promise.resolve(null),
      ),
      create: jest.fn().mockResolvedValue({}),
    },
    public_users: {
      ...reads.public_users,
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    staff: {
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: `staff-${staffRows.length + 1}`, ...data };
        staffRows.push(row);
        return Promise.resolve(row);
      }),
    },
    $transaction: <T>(fn: (tx: PrismaService) => Promise<T>): Promise<T> =>
      fn(asPrisma(db)),
  };
  return db;
}

const EMPLOYMENT_TERMS_PROFILE = {
  signed: true,
  dataClasses: [
    {
      data_class: 'staff_account',
      admitted_fields: [
        'name',
        'work_email',
        'role_grants',
        'school_assignment',
        'employment_terms',
      ],
    },
  ],
} as ActiveReleaseProfile;

describe('FR-096 POST /staff on a school grant', () => {
  let app: INestApplication;
  const db = database();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [StaffController],
      providers: [
        StaffService,
        StaffCoreService,
        { provide: StaffCoreCrudService, useValue: {} },
        { provide: StaffAssignmentsService, useValue: {} },
        {
          provide: StaffSeatReservation,
          useValue: {
            holdOrCloseSaga: jest.fn().mockResolvedValue('seat-1'),
            guardEffect: (
              _tenant: string,
              _seat: string,
              _saga: string,
              effect: () => Promise<unknown>,
            ) => effect(),
            settleQuietly: jest.fn(),
          },
        },
        { provide: AuditService, useValue: {} },
        { provide: 'SUPABASE_CLIENT', useValue: supabase },
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: ACTOR,
            tenant_id: TENANT,
            sessionId: 'synthetic-session',
            ...(impersonated ? { impersonationSessionId: 'support-1' } : {}),
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    invite.mockResolvedValue({
      data: { user: { id: INVITEE } },
      error: null,
    });
    grants = [grant()];
    revoked = [];
    labels = [];
    impersonated = false;
    staffRows = [];
  });

  const create = (over: Row = {}) =>
    request(app.getHttpServer())
      .post('/staff')
      .set('Idempotency-Key', 'e0000000-0000-4000-8000-000000000001')
      .send({
        fullName: 'Grace Teacher',
        email: 'grace@school.example',
        role: 'teacher',
        organizationId: SCHOOL,
        ...over,
      });

  const assertNothingWritten = () => {
    expect(staffRows).toEqual([]);
    expect(invite).not.toHaveBeenCalled();
    expect(supabase.auth.admin.createUser).not.toHaveBeenCalled();
    expect(db.profiles.create).not.toHaveBeenCalled();
  };

  it('AS-SG1: a grant-only administrator passes admission; the hire-date rule then refuses (current release posture)', async () => {
    const res = await create().expect(403);
    expect(JSON.stringify(res.body)).toContain('without a hire date');
    assertNothingWritten();
  });

  describe('with a profile admitting employment_terms (test seam, not current wiring)', () => {
    beforeAll(() => bindStaffV1ProfileSource(() => EMPLOYMENT_TERMS_PROFILE));
    afterAll(() => bindStaffV1ProfileSource(null));

    const hire = (over: Row = {}) =>
      create({ hireDate: '2027-01-05', ...over });

    it('AS-SG2: a grant-only administrator creates a teacher staff row at the granted school', async () => {
      await hire().expect(201);
      expect(staffRows).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          user_id: INVITEE,
        }),
      ]);
      expect(db.user_roles.create).not.toHaveBeenCalled();
    });

    it.each<[string, () => void]>([
      ['a teacher grant', () => (grants = [grant({ role: 'teacher' })])],
      ['no grant', () => (grants = [])],
      [
        'an ended grant',
        () => (grants = [grant({ effective_to: new Date('2026-02-01') })]),
      ],
      [
        'a scheduled grant',
        () => (grants = [grant({ effective_from: new Date('2099-01-01') })]),
      ],
      ['a revoked grant', () => (revoked = ['grant-1'])],
      [
        'a grant in another tenant',
        () => (grants = [grant({ tenant_id: OTHER_TENANT })]),
      ],
      ['an impersonated session', () => (impersonated = true)],
    ])('AS-SG3: refuses %s', async (_name, arrange) => {
      arrange();
      await hire().expect(403);
      assertNothingWritten();
    });

    it.each<[string, Row, number]>([
      ['school B', { organizationId: SIBLING }, 403],
      ['an unknown school', { organizationId: MISSING }, 403],
      ['no school', { organizationId: undefined }, 403],
      ['a second school in the request', { organization_id: SIBLING }, 403],
      ['the staff role admin', { role: 'admin' }, 403],
      ['the staff role bursar', { role: 'bursar' }, 403],
    ])('AS-SG3: refuses %s', async (_name, over, status) => {
      await hire(over).expect(status);
      assertNothingWritten();
    });

    it('AS-SG3: refuses a school of another tenant even with a grant row naming it', async () => {
      grants = [grant({ organization_id: FOREIGN })];
      await hire({ organizationId: FOREIGN }).expect(403);
      assertNothingWritten();
    });

    it('AS-SG4 (role-label case): a label administrator creates', async () => {
      grants = [];
      labels = [{ role: 'admin', organization_id: SCHOOL }];
      await hire().expect(201);
      expect(staffRows).toHaveLength(1);
    });

    it('AS-SG4 (role-label case): a label teacher is refused', async () => {
      grants = [];
      labels = [{ role: 'teacher', organization_id: SCHOOL }];
      await hire().expect(403);
      assertNothingWritten();
    });
  });
});
