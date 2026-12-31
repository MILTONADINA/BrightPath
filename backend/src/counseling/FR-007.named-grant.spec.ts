/**
 * Feature 10 FR-007, named grant binding: the counseling capability source
 * answers from the stored named grant through the feature 30 FR-072 reader.
 * The holder has access_grants rows only. The real controller, profile guard,
 * RolesGuard, idempotency guard, service and reader run; SupabaseGuard only
 * supplies the session. The release profile admits no counseling operation, so
 * the admitting case adds the one operation to the set and removes it again, as
 * FR-007.legacy-doors.spec.ts does.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import {
  grantWorld,
  PERSON,
  refusals,
  SCHOOL,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  COUNSELING_CAPABILITIES,
  type CounselingCapabilityId,
} from '../common/capabilities/counseling.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingCapabilityService } from './counseling-capability.service';
import { ENABLED_COUNSELING_OPERATIONS } from './counseling-profile.guard';
import { CounselingModule } from './counseling.module';

const REFERRAL = 'counseling.referral.create';
const OPERATION = 'counseling.referrals';
const STAFF = '40000000-0000-4000-8000-000000000001';
const LEARNER = '50000000-0000-4000-8000-000000000001';

const NO_FACTOR: readonly CounselingCapabilityId[] = [
  'counseling.disclose.request',
  'counseling.note.write',
  REFERRAL,
];
const FACTOR: readonly CounselingCapabilityId[] = [
  'counseling.case.read',
  'counseling.disclose.authorize',
  'counseling.note.read',
  'counseling.plan.write',
  'counseling.safeguarding.hold',
  'counseling.safeguarding.read',
  'counseling.safety.act',
];
const GRANTABLE = [...NO_FACTOR, ...FACTOR];
const UNGRANTABLE = COUNSELING_CAPABILITIES.filter(
  (id) => !GRANTABLE.includes(id),
);

/** The learner, and the person as the learner's class teacher. */
function world(): GrantWorld {
  const built = grantWorld({
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ],
    staff: [
      {
        id: STAFF,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: PERSON,
        deleted_at: null,
      },
    ],
  });
  // The one read here that filters through a relation.
  built.db.student_enrollments = {
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(
        where.tenant_id === TENANT &&
          where.student_id === LEARNER &&
          (where.class_sections as Row).class_teacher_id === STAFF
          ? { id: randomUUID() }
          : null,
      ),
  };
  const stored: Row[] = [];
  built.db.counseling_referrals = {
    findFirst: () => Promise.resolve(null),
    create: ({ data }: { data: Row }) => {
      // The two column defaults of the table.
      const row = {
        id: randomUUID(),
        status: 'submitted',
        status_at: new Date(),
        ...data,
      };
      stored.push(row);
      return Promise.resolve(row);
    },
    stored,
  };
  return built;
}

const storedReferrals = (built: GrantWorld): Row[] =>
  (built.db.counseling_referrals as { stored: Row[] }).stored;

async function appOver(
  built: GrantWorld,
  user: Row = {},
): Promise<INestApplication> {
  const audit = { log: jest.fn(), logAwait: jest.fn() };
  const module = await Test.createTestingModule({ imports: [CounselingModule] })
    .useMocker((token) => (token === AuditService ? audit : {}))
    .overrideProvider(PrismaService)
    .useValue(built.db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...user,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

async function refer(built: GrantWorld, user: Row = {}) {
  const app = await appOver(built, user);
  const response = await request(app.getHttpServer())
    .post('/counseling/referrals')
    .set('Idempotency-Key', randomUUID())
    .send({
      learner_id: LEARNER,
      category_code: 'wellbeing',
      intent_id: randomUUID(),
    });
  await app.close();
  return response;
}

const source = (built: GrantWorld) =>
  new CounselingCapabilityService(built.db as PrismaService);

describe('FR-007: the counseling source answers from the stored named grant', () => {
  const enabled = ENABLED_COUNSELING_OPERATIONS as Set<string>;

  describe('with the referral operation admitted', () => {
    beforeAll(() => {
      enabled.add(OPERATION);
    });
    afterAll(() => {
      enabled.delete(OPERATION);
    });

    it('admits a holder of the named grant and stores one referral', async () => {
      const built = world();
      built.named(REFERRAL);
      const response = await refer(built);
      expect(response.status).toBe(201);
      expect(storedReferrals(built)).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          referrer_principal_id: PERSON,
        }),
      ]);
    });

    it.each(refusals(REFERRAL))('refuses %s', async (_name, arrange) => {
      const built = world();
      arrange(built);
      const response = await refer(built);
      expect(response.status).toBe(404);
      expect(storedReferrals(built)).toEqual([]);
    });

    it.each([
      ['actorSub', { actorSub: randomUUID() }],
      ['impersonationSessionId', { impersonationSessionId: randomUUID() }],
    ])(
      'refuses an impersonated request (%s) before any grant is read',
      async (_name, user) => {
        const built = world();
        built.named(REFERRAL);
        const read = jest.spyOn(
          built.db.access_grants as { findMany: () => unknown },
          'findMany',
        );
        const response = await refer(built, user);
        expect(response.status).toBe(403);
        expect(read).not.toHaveBeenCalled();
        expect(storedReferrals(built)).toEqual([]);
      },
    );
  });

  it('a stored grant admits no operation the release profile leaves out', async () => {
    const built = world();
    built.named(REFERRAL);
    const response = await refer(built);
    expect(response.status).toBe(404);
    expect((response.body as { code?: string }).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(storedReferrals(built)).toEqual([]);
  });

  it('the school catalogue lists exactly the ten table ids, with their factor', () => {
    const listed = Object.entries(SCHOOL_CAPABILITIES)
      .filter(([id]) => id.startsWith('counseling.'))
      .map(([id, entry]) => [id, entry.mfa]);
    expect(Object.fromEntries(listed)).toEqual(
      Object.fromEntries([
        ...NO_FACTOR.map((id) => [id, 'NONE']),
        ...FACTOR.map((id) => [id, 'REQUIRED']),
      ]),
    );
    expect(UNGRANTABLE).toHaveLength(11);
  });

  it.each(NO_FACTOR)('holds %s only at the granted school', async (id) => {
    const built = world();
    built.named(id);
    await expect(source(built).has(TENANT, SCHOOL, PERSON, id)).resolves.toBe(
      true,
    );
    await expect(
      source(built).organizationsWith(TENANT, PERSON, id),
    ).resolves.toEqual([SCHOOL]);
  });

  it.each(FACTOR)(
    'admits nobody to %s without a proven second factor',
    async (id) => {
      const built = world();
      built.named(id);
      await expect(source(built).has(TENANT, SCHOOL, PERSON, id)).resolves.toBe(
        false,
      );
      await expect(
        source(built).organizationsWith(TENANT, PERSON, id),
      ).rejects.toMatchObject({ code: ErrorCode.SECURITY_STEP_UP_REQUIRED });
    },
  );

  it.each(UNGRANTABLE)('refuses %s even with a stored row', async (id) => {
    const built = world();
    built.named(id);
    await expect(source(built).has(TENANT, SCHOOL, PERSON, id)).resolves.toBe(
      false,
    );
    await expect(
      source(built).organizationsWith(TENANT, PERSON, id),
    ).resolves.toEqual([]);
  });
});
