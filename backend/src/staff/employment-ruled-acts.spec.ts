/**
 * Feature 17 AS-EC-AC4 to AC8 through the real routes: the guards, the replay
 * cache, the grant writer, the hire writer and the validation pipe are real;
 * the database and the sign-in are replaced. Nobody holds a user_roles row.
 */
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import * as intake from '../auth/bff-request-intake.guard';
import * as ceremony from '../auth/web-ceremonies/ceremony-context.helper';
import * as elevation from '../auth/web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import {
  type GrantWorld,
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SessionSecondFactorModule } from '../auth/role-grants/session-second-factor';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EncryptionService } from '../common/encryption.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SchoolCapabilityGrantsController } from '../school-capability-grants/school-capability-grants.controller';
import { SchoolCapabilityGrantsService } from '../school-capability-grants/school-capability-grants.service';
import { EmploymentChoicesController } from './employment-choices.controller';
import { EmploymentChoicesService } from './employment-choices.service';
import { EmploymentLinkageProposalController } from './employment-linkage-proposal.controller';
import { EmploymentLinkageProposalService } from './employment-linkage-proposal.service';
import { EmploymentPartitionWriteController } from './employment-partition-write.controller';
import { EmploymentPartitionWriteService } from './employment-partition-write.service';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { HiringAdministratorGuard } from './hire/hire-existing-member.authority';
import { HireExistingMemberController } from './hire/hire-existing-member.controller';
import { HireExistingMemberService } from './hire/hire-existing-member.service';

const ADMIN = '30000000-0000-4000-8000-000000000002';
const SECOND = '30000000-0000-4000-8000-000000000009';
const MEMBER = '30000000-0000-4000-8000-000000000003';
const OTHER_MEMBER = '30000000-0000-4000-8000-000000000004';

let app: INestApplication;
let world: GrantWorld;
let factorLive: boolean;
let beforeLock: () => void;

const names: Record<string, string> = {
  [MEMBER]: 'Musa',
  [OTHER_MEMBER]: 'Moraa',
};

beforeEach(async () => {
  factorLive = true;
  beforeLock = () => undefined;
  world = grantWorld();
  for (const id of [ADMIN, SECOND, MEMBER, OTHER_MEMBER]) {
    world.rows('profiles').push({
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
      full_name: names[id] ?? 'Someone',
    });
  }
  // The school starts with its administrator and its members; nothing else.
  world.grant({ principal_id: ADMIN, role: 'school_administrator' });
  for (const id of [SECOND, MEMBER, OTHER_MEMBER])
    world.grant({ principal_id: id, role: 'teacher' });
  Object.assign(world.db, {
    $executeRaw: () => {
      beforeLock();
      return Promise.resolve(1);
    },
    $queryRaw: (...query: unknown[]) => {
      const sql = JSON.stringify(query);
      if (sql.includes('auth_mfa_elevations'))
        return Promise.resolve(
          factorLive
            ? [
                {
                  factor_id: 'f',
                  elevated_at: new Date(),
                  principal_epoch: 1,
                  has_verified_factor: true,
                },
              ]
            : [],
        );
      if (sql.includes('access_duty_')) return Promise.resolve([{ pairs: [] }]);
      if (sql.includes('clock_timestamp'))
        return Promise.resolve([
          { epoch_ms: Date.now(), isolation: 'read committed' },
        ]);
      return Promise.resolve([{ max_students: null, max_staff: null }]);
    },
  });
  const staff = world.db.staff as {
    create: (a: { data: Record<string, unknown> }) => Promise<unknown>;
  };
  const create = staff.create;
  // The join the database would do: the staff row's person.
  staff.create = (args) =>
    create({
      data: {
        deleted_at: null,
        ...args.data,
        profiles: { tenant_id: TENANT },
        users: {
          tenant_id: TENANT,
          first_name: names[args.data.user_id as string],
          last_name: '',
        },
      },
    });
  Object.assign(world.db.quota_reservations as object, {
    aggregate: () => Promise.resolve({ _sum: { units: 0 } }),
  });

  const module = await Test.createTestingModule({
    imports: [PrismaModule, SessionSecondFactorModule],
    controllers: [
      HireExistingMemberController,
      SchoolCapabilityGrantsController,
      EmploymentChoicesController,
      EmploymentRelationshipsController,
      EmploymentRelationshipsBoundaryController,
      EmploymentPartitionWriteController,
      EmploymentLinkageProposalController,
    ],
    providers: [
      HiringAdministratorGuard,
      HireExistingMemberService,
      SchoolCapabilityGrantsService,
      EmploymentChoicesService,
      EmploymentRelationshipsTermsService,
      EmploymentRelationshipsReadService,
      EmploymentRelationshipsExitService,
      EmploymentRelationshipsLinkageService,
      EmploymentPartitionWriteService,
      EmploymentLinkageProposalService,
      {
        provide: EncryptionService,
        useValue: {
          encrypt: (v: string) => `sealed:${v}`,
          decrypt: (v: string) => v.replace('sealed:', ''),
        },
      },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: { context: {} } },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(world.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        const sub = r.headers['x-principal'] ?? PERSON;
        r.user = {
          sub,
          tenant_id: TENANT,
          sessionId: 'session-1',
          actorSub: r.headers['x-impersonator'],
        };
        attachSnapshot(r, {
          kind: 'request',
          assurance: factorLive ? 'aal2' : 'aal1',
          subjectId: sub,
          mfa: { sessionProven: factorLive },
        } as unknown as Parameters<typeof attachSnapshot>[1]);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(async () => {
  jest.restoreAllMocks();
  await app.close();
});

const as = (principal: string) => ({ 'x-principal': principal });
const get = (path: string, who = PERSON) =>
  request(app.getHttpServer()).get(path).set(as(who));
const post = (path: string, body: object, who = PERSON) =>
  request(app.getHttpServer()).post(path).set(as(who)).send(body);
const del = (path: string, body: object, who = PERSON) =>
  request(app.getHttpServer()).delete(path).set(as(who)).send(body);

const reauthed = (principal: string) =>
  world.rows('session_reauth_proofs').push({
    id: randomUUID(),
    tenant_id: TENANT,
    user_id: principal,
    session_id: 'session-1',
    authenticated_at: new Date(),
    method: 'password',
  });

const named = (who: string, ...capabilities: string[]) =>
  capabilities.forEach((c) => world.named(c, { principal_id: who }));

async function hired(userId: string): Promise<string> {
  const done = await post(`/schools/${SCHOOL}/staff-records`, { userId }, ADMIN)
    .set('Idempotency-Key', randomUUID())
    .expect(201);
  return done.body.staffId as string;
}

const employmentBody = (staffId: string) => ({
  intent_id: randomUUID(),
  staff_id: staffId,
  organization_id: SCHOOL,
  effective_from: '2026-01-05',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'Head office',
  proof_date: '2026-01-02',
});

async function employed(userId = MEMBER) {
  const staffId = await hired(userId);
  named(SECOND, 'hr.employment.create');
  const made = await post('/hr/employments', employmentBody(staffId), SECOND);
  expect(made.status).toBe(201);
  return { staffId, id: made.body.employment.id as string };
}

const contact = () => ({ intent_id: randomUUID(), phone: '+254700000001' });

describe('AS-EC-AC4 an empty school, through product routes only', () => {
  it('records staff, grants, employment and a partition value', async () => {
    reauthed(ADMIN);
    const staffId = await hired(MEMBER);
    // The grant route takes a browser session with a role-grant step-up; the
    // web session store is not part of this feature, so it is stood in for.
    const browser = [
      jest.spyOn(intake, 'hasValidatedBffPrincipal').mockReturnValue(true),
      jest
        .spyOn(elevation, 'requirePurposeElevation')
        .mockResolvedValue(undefined as never),
      jest
        .spyOn(ceremony, 'resolveCeremonyContext')
        .mockResolvedValue({ sessionId: 'web-session' } as never),
    ];
    world.rows('session_elevations').push({
      id: 'step-up',
      tenant_id: TENANT,
      user_id: ADMIN,
      session_id: 'web-session',
      purpose: 'ROLE_GRANT',
      revoked_at: null,
    });
    Object.assign(world.db.audit_logs as object, {
      findFirst: () => Promise.resolve(null),
    });
    for (const capability of [
      'hr.employment.create',
      'hr.employment.read',
      'hr.partition.contact.write',
      'hr.partition.contact.read',
    ]) {
      const granted = await post(
        `/access/schools/${SCHOOL}/capabilities`,
        {
          intent_id: randomUUID(),
          capability,
          person_id: PERSON,
          effective_to: new Date(Date.now() + 86_400_000).toISOString(),
          reason: 'HR duty',
        },
        ADMIN,
      ).set('Idempotency-Key', randomUUID());
      expect([capability, granted.status, granted.body.code]).toEqual([
        capability,
        201,
        undefined,
      ]);
    }
    browser.forEach((spy) => spy.mockRestore());
    const made = await post('/hr/employments', employmentBody(staffId));
    expect(made.status).toBe(201);
    const id = made.body.employment.id as string;
    const body = contact();
    const written = await post(
      `/hr/employments/${id}/partitions/contact`,
      body,
    );
    expect(written.status).toBe(201);
    await post(`/hr/employments/${id}/partitions/contact`, body).expect(201);
    expect(world.rows('hr_partition_contact')).toHaveLength(1);
    await post(`/hr/employments/${id}/partitions/contact`, {
      ...body,
      phone: '+254700000002',
    }).expect(409);
    const read = await get(
      `/hr/staff/${staffId}/partitions/contact?purpose=onboarding`,
    ).expect(200);
    expect(read.body.data[0].payload).toEqual({
      phone: '+254700000001',
      address_line: null,
    });
  });
});

describe('AS-EC-AC5 who may not write a partition', () => {
  it.each<[string, () => void]>([
    ['no grant', () => undefined],
    ['the read grant alone', () => named(PERSON, 'hr.partition.contact.read')],
    ['another partition', () => named(PERSON, 'hr.partition.health.write')],
    [
      'a sibling school',
      () =>
        world.named('hr.partition.contact.write', {
          organization_id: SIBLING,
        }),
    ],
    [
      'another tenant',
      () =>
        world.named('hr.partition.contact.write', {
          tenant_id: '10000000-0000-4000-8000-000000000002',
        }),
    ],
  ])('%s writes nothing', async (_name, arrange) => {
    const { id } = await employed();
    arrange();
    const refused = await post(
      `/hr/employments/${id}/partitions/contact`,
      contact(),
    );
    expect([403, 404]).toContain(refused.status);
    expect(world.rows('hr_partition_contact')).toHaveLength(0);
  });

  it('a support session, a missing factor and the person themself', async () => {
    const { id } = await employed();
    named(PERSON, 'hr.partition.contact.write');
    named(MEMBER, 'hr.partition.contact.write');
    const path = `/hr/employments/${id}/partitions/contact`;
    await post(path, contact()).set('x-impersonator', ADMIN).expect(403);
    await post(path, contact(), MEMBER).expect(403);
    factorLive = false;
    const refused = await post(path, contact()).expect(403);
    expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    expect(world.rows('hr_partition_contact')).toHaveLength(0);
  });

  it('a value that is not the partition’s own is refused', async () => {
    const { id } = await employed();
    named(PERSON, 'hr.partition.contact.write');
    await post(`/hr/employments/${id}/partitions/contact`, {
      ...contact(),
      bank_name: 'Any',
    }).expect(400);
    expect(world.rows('hr_partition_contact')).toHaveLength(0);
  });
});

describe('AS-EC-AC8 what changes during the wait for the lock', () => {
  it.each<[string, () => void]>([
    [
      'the grant is withdrawn',
      () => {
        world
          .rows('access_grants')
          .filter((row) =>
            (row.operations as string[]).includes('hr.partition.contact.write'),
          )
          .forEach((row) => world.revoke(row));
      },
    ],
    [
      'the second factor runs out',
      () => {
        factorLive = false;
      },
    ],
  ])('%s: no row and the key stays free', async (_name, change) => {
    const { id } = await employed();
    named(PERSON, 'hr.partition.contact.write');
    const path = `/hr/employments/${id}/partitions/contact`;
    const body = contact();
    const key = randomUUID();
    beforeLock = change;
    await post(path, body).set('Idempotency-Key', key).expect(403);
    expect(world.rows('hr_partition_contact')).toHaveLength(0);
    beforeLock = () => undefined;
    factorLive = true;
    named(PERSON, 'hr.partition.contact.write');
    await post(path, body).set('Idempotency-Key', key).expect(201);
  });
});

describe('AS-EC-AC6 cancelling a scheduled exit', () => {
  const ending = () => ({
    intent_id: randomUUID(),
    effective_at: new Date(Date.now() + 86_400_000).toISOString(),
    reason: 'End of contract',
    expected_version: 1,
  });

  it('needs step-up and another person than the scheduler or the leaver', async () => {
    const { id } = await employed();
    const path = `/hr/employments/${id}/exit`;
    named(PERSON, 'hr.exit.schedule');
    named(ADMIN, 'hr.exit.schedule');
    named(MEMBER, 'hr.exit.schedule');
    reauthed(PERSON);
    reauthed(MEMBER);
    await post(path, ending(), MEMBER).expect(403);
    await post(path, { ...ending(), expected_version: 2 }).expect(409);
    await post(path, ending()).expect(201);
    const cancel = { intent_id: randomUUID(), reason: 'Renewed' };
    await del(path, cancel).expect(403);
    await del(path, cancel, MEMBER).expect(403);
    await del(path, cancel, ADMIN).expect(403);
    expect(world.rows('hr_exit_transitions')[0].state).toBe('scheduled');
    reauthed(ADMIN);
    await del(path, cancel, ADMIN).expect(200);
    await del(path, cancel, ADMIN).expect(200);
    await del(path, { ...cancel, reason: 'Other' }, ADMIN).expect(409);
  });
});

describe('AS-EC-AC7 linking two staff records of one person', () => {
  it('one proposes, another confirms the version read', async () => {
    const left = await hired(MEMBER);
    const right = await hired(OTHER_MEMBER);
    for (const who of [PERSON, SECOND, MEMBER]) named(who, 'hr.linkage.verify');
    const propose = (who = PERSON, proof = 'person_confirmed') =>
      post(
        `/hr/schools/${SCHOOL}/linkage-proposals`,
        {
          intent_id: randomUUID(),
          left_staff_id: left,
          right_staff_id: right,
          proof_class: proof,
        },
        who,
      );
    await propose(MEMBER).expect(403);
    const first = await propose().expect(201);
    const path = `/hr/linkage-proposals/${first.body.id}/confirm`;
    const confirm = (version: number, who: string) =>
      post(path, { intent_id: randomUUID(), expected_version: version }, who);
    reauthed(PERSON);
    await confirm(1, PERSON).expect(403);
    await confirm(1, SECOND).expect(403);
    reauthed(SECOND);
    reauthed(MEMBER);
    await confirm(1, MEMBER).expect(403);
    await propose(PERSON, 'school_records_compared').expect(201);
    await confirm(1, SECOND).expect(409);
    const list = await get(
      `/hr/schools/${SCHOOL}/linkage-proposals`,
      SECOND,
    ).expect(200);
    expect(list.body.data[0]).toMatchObject({
      version: 2,
      can_confirm: true,
      left_name: expect.stringMatching(/Musa|Moraa/),
    });
    expect(world.rows('hr_linkages')).toHaveLength(0);
    await confirm(2, SECOND).expect(201);
    expect(world.rows('hr_linkages')).toHaveLength(1);
  });
});

/** One complete value set per partition, as its write route accepts it. */
const VALUES: Record<string, Record<string, string | number>> = {
  contact: { phone: '+254700000001' },
  identity: { document_type: 'passport', document_number: 'A1' },
  safeguarding: { check_outcome: 'clear', checked_on: '2026-01-05' },
  qualifications: { title: 'Diploma' },
  health: { accommodation: 'None needed' },
  conduct: { record_kind: 'grievance', occurred_on: '2026-01-05' },
  performance: { rating: 'meets', reviewed_on: '2026-01-05' },
  compensation: {
    currency: 'KES',
    pay_amount_minor: 100,
    pay_period: 'month',
  },
  bank_tax: { bank_name: 'Any', account_number: '1' },
};

const noOtherRead = async () => {
  await get('/hr/employments').expect(403);
};

describe('AS-EC-AC9 the holder of one write grant reaches that act', () => {
  it.each(Object.keys(VALUES))(
    '%s: picks the person and saves, and reads nothing else',
    async (partition) => {
      const { staffId, id } = await employed();
      named(PERSON, `hr.partition.${partition}.write`);
      const listed = await get('/hr/employment-choices').expect(200);
      expect(listed.body.data).toEqual([
        {
          staff_id: staffId,
          organization_id: SCHOOL,
          school_name: expect.any(String),
          display_name: 'Musa',
          employment: {
            id,
            current_version: 1,
            effective_from: null,
            effective_to: null,
            exit: null,
          },
        },
      ]);
      await post(`/hr/employments/${id}/partitions/${partition}`, {
        intent_id: randomUUID(),
        ...VALUES[partition],
      }).expect(201);
      expect(world.rows(`hr_partition_${partition}`)).toHaveLength(1);
      await noOtherRead();
    },
  );

  it('hr.linkage.verify alone: picks the other record and proposes', async () => {
    const left = await hired(MEMBER);
    const right = await hired(OTHER_MEMBER);
    named(PERSON, 'hr.linkage.verify');
    const listed = await get('/hr/employment-choices').expect(200);
    expect(
      listed.body.data.map((row: { employment: unknown }) => row.employment),
    ).toEqual([null, null]);
    await post(`/hr/schools/${SCHOOL}/linkage-proposals`, {
      intent_id: randomUUID(),
      left_staff_id: left,
      right_staff_id: right,
      proof_class: 'person_confirmed',
    }).expect(201);
    expect(world.rows('hr_linkage_proposals')).toHaveLength(1);
    await noOtherRead();
  });

  it('staff_id answers that one person only', async () => {
    const { staffId } = await employed();
    await hired(OTHER_MEMBER);
    named(PERSON, 'hr.partition.contact.write');
    const one = await get(`/hr/employment-choices?staff_id=${staffId}`).expect(
      200,
    );
    expect(
      one.body.data.map((row: { staff_id: string }) => row.staff_id),
    ).toEqual([staffId]);
    const none = await get(
      `/hr/employment-choices?staff_id=${randomUUID()}`,
    ).expect(200);
    expect(none.body.data).toEqual([]);
    await get('/hr/employment-choices?staff_id=x').expect(400);
  });
});

describe('AS-EC-AC10 who the staff choices answer', () => {
  const write = 'hr.partition.contact.write';

  it.each<[string, () => void]>([
    ['no grant', () => undefined],
    [
      'a partition read grant alone',
      () => named(PERSON, 'hr.partition.contact.read'),
    ],
    [
      'a role label only',
      () => world.grant({ principal_id: PERSON, role: 'teacher' }),
    ],
    [
      'another tenant',
      () =>
        world.named(write, {
          tenant_id: '10000000-0000-4000-8000-000000000002',
        }),
    ],
  ])('%s is refused', async (_name, arrange) => {
    await employed();
    arrange();
    await get('/hr/employment-choices').expect(403);
  });

  it('a sibling school grant shows nobody of this school', async () => {
    const { staffId } = await employed();
    world.grant({
      principal_id: PERSON,
      role: 'teacher',
      organization_id: SIBLING,
    });
    world.named(write, { organization_id: SIBLING });
    const all = await get('/hr/employment-choices').expect(200);
    expect(all.body.data).toEqual([]);
    const one = await get(`/hr/employment-choices?staff_id=${staffId}`).expect(
      200,
    );
    expect(one.body.data).toEqual([]);
  });

  it('a support session and a missing second factor are refused', async () => {
    await employed();
    named(PERSON, write);
    await get('/hr/employment-choices')
      .set('x-impersonator', ADMIN)
      .expect(403);
    factorLive = false;
    const refused = await get('/hr/employment-choices').expect(403);
    expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
  });

  it('reading at one school shows no period or exit at another', async () => {
    const { id } = await employed();
    const other = randomUUID();
    world.rows('staff').push({
      id: other,
      tenant_id: TENANT,
      organization_id: SIBLING,
      user_id: OTHER_MEMBER,
      deleted_at: null,
      profiles: { tenant_id: TENANT },
      users: { tenant_id: TENANT, first_name: 'Moraa', last_name: '' },
    });
    world.rows('hr_employments').push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SIBLING,
      staff_id: other,
      status: 'active',
      current_version: 2,
      effective_from: new Date('2025-01-01T00:00:00Z'),
      effective_to: null,
    });
    named(PERSON, 'hr.employment.read');
    world.grant({
      principal_id: PERSON,
      role: 'teacher',
      organization_id: SIBLING,
    });
    world.named(write, { organization_id: SIBLING });
    const listed = await get('/hr/employment-choices').expect(200);
    const at = (school: string) =>
      listed.body.data.find(
        (row: { organization_id: string }) => row.organization_id === school,
      ).employment;
    expect(at(SCHOOL)).toMatchObject({ id, effective_from: '2026-01-05' });
    expect(at(SIBLING)).toMatchObject({
      current_version: 2,
      effective_from: null,
    });
  });
});
