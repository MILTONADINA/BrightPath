import { attachSnapshot } from '../../../auth-ceremonies/authorization-snapshot.helper';
import { HireExistingMemberController } from '../../../staff/hire/hire-existing-member.controller';
import { HireExistingMemberService } from '../../../staff/hire/hire-existing-member.service';
import { HiringAdministratorGuard } from '../../../staff/hire/hire-existing-member.authority';
import { IdempotencyInterceptor } from '../../../common/interceptors/idempotency.interceptor';
import { PurposeElevationInterceptor } from '../../web-credentials/purpose-elevation.interceptor';
/**
 * Feature 30 FR-090 / FR-074 (AS-R7-AC3, AC4): the tenant-owner routes over the
 * record a real sign-up writes, on the replayed migration chain. Each request
 * is HTTP through the real controller, RolesGuard, validation pipe, lifecycle
 * authority, role-grants providers, step-up verifier, factor and elevation
 * stores and service. Stand-ins: SupabaseGuard (it only sets the signed-in
 * principal), the BFF session lookup, the elevation row (granted through the
 * store, not the password ceremony) and the domain proof provider.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
  type Provider,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BrightPathValidationPipe } from '../../../common/validation/brightpath-validation.pipe';
import { SetupType } from '../../../organization/dto/initialize-org.dto';
import { PlatformTenantsService } from '../../../platform/platform-tenants.service';
import { DomainClaimController } from '../../../platform/tenant-lifecycle/domain-claim.controller';
import { DomainClaimService } from '../../../platform/tenant-lifecycle/domain-claim.service';
import { TENANT_DOMAIN_PROOF } from '../../../platform/tenant-lifecycle/domain-proof.port';
import { SlugClaimController } from '../../../platform/tenant-lifecycle/slug-claim.controller';
import { SlugClaimService } from '../../../platform/tenant-lifecycle/slug-claim.service';
import { FakeDomainProof } from '../../../platform/tenant-lifecycle/testing/domain-proof.fake';
import { PrismaService } from '../../../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../../../release-authority/testing/release-authority-pglite.fixtures';
import { LifecycleTimelineController } from '../../../tenancy-lifecycle/lifecycle-timeline.controller';
import { LifecycleTimelineService } from '../../../tenancy-lifecycle/lifecycle-timeline.service';
import { SchoolArchiveController } from '../../../tenancy-lifecycle/school-archive.controller';
import { SchoolArchiveService } from '../../../tenancy-lifecycle/school-archive.service';
import { SchoolCreateController } from '../../../tenancy-lifecycle/school-create.controller';
import { SchoolGroupController } from '../../../tenancy-lifecycle/school-group.controller';
import { SchoolCreateService } from '../../../tenancy-lifecycle/school-create.service';
import { SchoolMoveController } from '../../../tenancy-lifecycle/school-move.controller';
import { SchoolMoveService } from '../../../tenancy-lifecycle/school-move.service';
import { SchoolRenameController } from '../../../tenancy-lifecycle/school-rename.controller';
import { SchoolRenameService } from '../../../tenancy-lifecycle/school-rename.service';
import { SessionElevationTenancyLifecycleStepUp } from '../../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { StaffTransferController } from '../../../tenancy-lifecycle/staff-transfer.controller';
import { StaffTransferService } from '../../../tenancy-lifecycle/staff-transfer.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../../../tenancy-lifecycle/tenant-cancellation.controller';
import {
  TENANT_BILLING_STOP,
  UnconfiguredTenantBillingStop,
} from '../../../tenancy-lifecycle/tenant-cancellation.helper';
import { TenantCancellationService } from '../../../tenancy-lifecycle/tenant-cancellation.service';
import { SupabaseGuard } from '../../supabase.guard';
import { PurposeElevationVerifier } from '../../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../../web-credentials/session-elevation.store';
import { MfaBindingStore } from '../../web-ceremonies/mfa-binding.store';
import { WEB_CEREMONIES_RUNTIME } from '../../web-ceremonies/web-ceremonies.token';
import { AuthoritySourceResolver } from '../authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../role-grant-module-adapters';
import { RoleGrantsModule } from '../role-grants.module';
import { RoleGrantsService } from '../role-grants.service';
import {
  ownerRows,
  providerSubject,
  seedRoleLabels,
  signUp,
  startWholeChain,
} from './tenant-owner.spec-helper';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
  type ProvisioningWorld,
} from './provisioned-owner.spec-helper';

jest.setTimeout(180_000);

jest.mock('../../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const NOT_GRANTED = 'LIFECYCLE.OPERATION.NOT_GRANTED';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let resolver: AuthoritySourceResolver;
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
/** The session the BFF would have admitted for the next request. */
let acting: {
  userId: string;
  tenantId: string;
  sessionId: string;
  /** Set for a support session: userId is then the impersonated person. */
  actorSub?: string;
} = { userId: '', tenantId: '', sessionId: '' };

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  db = await startWholeChain();
  prisma = db.prisma;
  factors = new MfaBindingStore(prisma);
  elevations = new SessionElevationStore(prisma);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () => Promise.resolve({ binding: { ...acting, generation: 1 } }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: factors,
      elevations,
    }),
  };
  const roleGrants: Provider[] = Reflect.getMetadata(
    'providers',
    RoleGrantsModule,
  );
  const module = await Test.createTestingModule({
    controllers: [
      HireExistingMemberController,
      SchoolCreateController,
      SchoolGroupController,
      SchoolRenameController,
      SchoolArchiveController,
      SchoolMoveController,
      StaffTransferController,
      SlugClaimController,
      DomainClaimController,
      TenantCancellationController,
      LifecycleTimelineController,
    ],
    providers: [
      ...roleGrants.filter((provider) => provider !== RoleGrantsService),
      TenancyLifecycleAuthority,
      SessionElevationTenancyLifecycleStepUp,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useExisting: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useExisting: SessionElevationTenancyLifecycleStepUp,
      },
      HireExistingMemberService,
      HiringAdministratorGuard,
      SchoolCreateService,
      SchoolRenameService,
      SchoolArchiveService,
      SchoolMoveService,
      StaffTransferService,
      SlugClaimService,
      DomainClaimService,
      TenantCancellationService,
      LifecycleTimelineService,
      { provide: TENANT_BILLING_STOP, useClass: UnconfiguredTenantBillingStop },
      {
        provide: TENANT_DOMAIN_PROOF,
        useFactory: () => {
          const provider = new FakeDomainProof();
          provider.clock = () => new Date();
          return provider;
        },
      },
      {
        provide: PrismaService,
        // A duplicate error closes the single PGlite socket. Let PostgreSQL
        // arbitrate the insert and translate only an actual skipped row.
        useValue: prisma.$extends({
          query: {
            idempotency_keys: {
              async create({ args }) {
                const [row] = await prisma.idempotency_keys.createManyAndReturn(
                  {
                    data: args.data,
                    skipDuplicates: true,
                  },
                );
                if (!row)
                  throw Object.assign(new Error('Duplicate reservation'), {
                    code: 'P2002',
                  });
                return row;
              },
            },
          },
        }),
      },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest(), {
          __bff: true,
          user: {
            sub: acting.userId,
            id: acting.userId,
            userId: acting.userId,
            tenant_id: acting.tenantId,
            ...(acting.actorSub
              ? {
                  actorSub: acting.actorSub,
                  impersonationSessionId: acting.sessionId,
                }
              : {}),
          },
        });
        if (context.getClass() === HireExistingMemberController) {
          attachSnapshot(context.switchToHttp().getRequest(), {
            assurance: 'aal2',
          } as Parameters<typeof attachSnapshot>[1]);
        }
        return true;
      },
    })
    .compile();
  resolver = module.get(AuthoritySourceResolver);
  app = module.createNestApplication();
  app.useGlobalInterceptors(
    new PurposeElevationInterceptor(runtime),
    new IdempotencyInterceptor(module.get(PrismaService)),
  );
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
beforeAll(async () => {
  Object.assign(process.env, PROVISIONING_ENV);
  provisioning = await provisioningWorld(prisma);
});
afterAll(async () => {
  process.env = saved;
  await app.close();
  await db.stop();
  jest.restoreAllMocks();
});

/** This person signs in to this tenant and completes the lifecycle step-up. */
async function stepUp(
  userId: string,
  tenantId: string,
  age = 1000,
): Promise<void> {
  acting = { userId, tenantId, sessionId: randomUUID() };
  if ((await factors.active(userId)).length === 0) {
    await prisma.mfa_factor_bindings.create({
      data: {
        user_id: userId,
        provider_factor_id: randomUUID(),
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: acting.sessionId,
        enrolment_generation: 1,
        enrolment_handle_digest: 'digest',
        pending_expires_at: new Date(Date.now() + 600_000),
        activated_at: new Date(),
      },
    });
  }
  const [factor] = await factors.active(userId);
  await elevations.grant(
    { tenantId, userId, sessionId: acting.sessionId, sessionGeneration: 1 },
    'TENANT_LIFECYCLE',
    { id: factor.providerFactorId, version: factor.factorVersion },
    'PASSWORD_TOTP',
    Date.now() - age,
  );
}

/** A group founder, signed in and stepped up. */
/** A member of the tenant holding the owner and administrator labels. */
async function labelled(tenantId: string): Promise<void> {
  const person = await providerSubject(prisma);
  await prisma.profiles.create({
    data: {
      id: person.id,
      tenant_id: tenantId,
      email: person.email,
      full_name: 'Fixture Administrator',
      status: 'active',
    },
  });
  await seedRoleLabels(prisma, person.id, tenantId, ['owner', 'admin']);
  await stepUp(person.id, tenantId);
}

async function founder() {
  const made = await signUp(prisma, { setupType: SetupType.GROUP });
  await stepUp(made.founder, made.tenantId);
  return made;
}
type Founder = Awaited<ReturnType<typeof founder>>;

const post = (path: string, body: object) =>
  request(app.getHttpServer()).post(path).send(body);

async function ok(path: string, body: object) {
  const response = await post(path, body);
  if (response.status >= 300) {
    throw new Error(`${response.status} ${JSON.stringify(response.body)}`);
  }
  return response.body;
}

const createSchool = (who: Founder) =>
  ok('/organization/schools', {
    group_root_id: who.organizationId,
    display_name: `School ${randomUUID().slice(0, 8)}`,
    school_type: 'secondary',
    intent_id: randomUUID(),
  });

const claimSlug = (tenantId: string) =>
  post(`/platform/tenants/${tenantId}/slug-claims`, {
    slug: `claim-${randomUUID().slice(0, 8)}`,
    intent_id: randomUUID(),
  });

async function cancel(who: Founder) {
  const subscription = await prisma.tenant_subscription.create({
    data: { tenant_id: who.tenantId, status: 'active' },
  });
  await prisma.tenant_cancellation_policies.create({
    data: {
      tenant_id: who.tenantId,
      version: 1,
      notice_period_days: 30,
      appeal_period_days: 14,
      reactivation_window_days: 90,
      retained_paths: [],
      source_ref: 'fixture-policy',
      state: 'approved',
      approved_by: who.founder,
      approved_at: new Date(),
      valid_from: new Date(Date.now() - 60_000),
    },
  });
  return ok(`/platform/tenants/${who.tenantId}/cancellations`, {
    subscription_id: subscription.id,
    policy_version: 1,
    requested_effective_at: new Date().toISOString(),
    reason: 'Closing the institution',
    intent_id: randomUUID(),
  });
}

describe('FR-090 AS-R7-AC4 the founder recorded by sign-up', () => {
  it('J039 school.create: stores the new school', async () => {
    const who = await founder();
    const made = await createSchool(who);
    await expect(
      prisma.schools.count({
        where: { id: made.school_id, tenant_id: who.tenantId },
      }),
    ).resolves.toBe(1);
  });

  it('J033 school.rename: stores the new name', async () => {
    const who = await founder();
    const school = await createSchool(who);
    await ok(`/organization/schools/${school.organization_id}/name-versions`, {
      display_name: 'Renamed School',
      base_version: 0,
      intent_id: randomUUID(),
    });
    await expect(
      prisma.organizations.findFirst({
        where: { id: school.organization_id, tenant_id: who.tenantId },
        select: { name: true },
      }),
    ).resolves.toEqual({ name: 'Renamed School' });
  });

  it('J040 school.archive: archives the school', async () => {
    const who = await founder();
    const school = await createSchool(who);
    await ok(`/organization/schools/${school.organization_id}/archive`, {
      reason: 'Campus closed',
      intent_id: randomUUID(),
    });
    await expect(
      prisma.school_archives.count({
        where: {
          organization_id: school.organization_id,
          tenant_id: who.tenantId,
        },
      }),
    ).resolves.toBe(1);
  });

  it('J037 school.move: moves the school to the other group', async () => {
    const who = await founder();
    const school = await createSchool(who);
    const other = await createGroup();
    await ok(`/organization/schools/${school.organization_id}/move`, {
      destination_parent_id: other.id,
      expected_parent_id: who.organizationId,
      reason: 'Regional realignment',
      intent_id: randomUUID(),
    });
    await expect(
      prisma.organizations.findFirst({
        where: { id: school.organization_id, tenant_id: who.tenantId },
        select: { parent_organization_id: true },
      }),
    ).resolves.toEqual({ parent_organization_id: other.id });
  });

  it('J038 staff.school.transfer: moves the staff member', async () => {
    const who = await founder();
    const from = await createSchool(who);
    const to = await createSchool(who);
    const grants: string[] = [];
    const staff = {
      id: await staffAt(who.tenantId, from.organization_id, grants),
    };
    await ok('/organization/staff-transfers', {
      staff_id: staff.id,
      source_organization_id: from.organization_id,
      destination_organization_id: to.organization_id,
      reason: 'Staffing balance',
      intent_id: randomUUID(),
    });
    expect(grants).toHaveLength(2);
    for (const grant_id of grants) {
      const where = {
        tenant_id: who.tenantId,
        organization_id: from.organization_id,
        grant_id,
        reason: 'transferred',
      };
      await expect(
        prisma.access_grant_revocations.count({ where }),
      ).resolves.toBe(1);
      await expect(
        prisma.access_grant_events.count({
          where: { ...where, kind: 'REVOKED' },
        }),
      ).resolves.toBe(1);
    }
    await expect(
      prisma.staff.findFirst({
        where: { id: staff.id, tenant_id: who.tenantId },
        select: { organization_id: true },
      }),
    ).resolves.toEqual({ organization_id: to.organization_id });
  });

  it('J041 tenant.slug.claim: reserves the slug', async () => {
    const who = await founder();
    const response = await claimSlug(who.tenantId);
    expect([response.status, response.body]).toMatchObject([
      201,
      { tenant_id: who.tenantId, state: 'reserved' },
    ]);
  });

  it('J042 tenant.domain.claim: records the claim and its challenge', async () => {
    const who = await founder();
    const domain = `school-${randomUUID().slice(0, 8)}.example`;
    const claim = await ok(`/platform/tenants/${who.tenantId}/domain-claims`, {
      domain,
      intent_id: randomUUID(),
    });
    expect(claim).toMatchObject({ domain, state: 'pending' });
    expect(claim.challenge_ref).toEqual(expect.any(String));
  });

  it('J035 tenant.cancel: records the cancellation', async () => {
    const who = await founder();
    await expect(cancel(who)).resolves.toMatchObject({
      tenant_id: who.tenantId,
      state: 'scheduled',
    });
  });

  it('J036 tenant.lifecycle.read: answers the recorded events', async () => {
    const who = await founder();
    await cancel(who);
    const response = await request(app.getHttpServer()).get(
      `/platform/tenants/${who.tenantId}/lifecycle`,
    );
    expect(response.status).toBe(200);
    expect(response.body.items.length).toBeGreaterThan(0);
  });
});

describe('FR-074 AS-R7-AC3who is refused', () => {
  const refused = async (tenantId: string) => {
    const response = await claimSlug(tenantId);
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).toContain(NOT_GRANTED);
  };

  it('a platform-created tenant has no record and its routes refuse', async () => {
    // The creating operator: a user row the audit fact can name.
    const operator = await providerSubject(prisma);
    await prisma.public_users.create({
      data: {
        id: operator.id,
        email: operator.email,
        first_name: 'Fixture',
        last_name: 'Operator',
      },
    });
    const tenant = await new PlatformTenantsService(
      prisma,
      new SlugClaimService(prisma),
    ).createTenant(
      { name: `Platform ${randomUUID().slice(0, 8)}`, country_code: 'KE' },
      operator.id,
    );
    await expect(
      prisma.tenant_owner_records.count({ where: { tenant_id: tenant.id } }),
    ).resolves.toBe(0);
    await labelled(tenant.id);
    await refused(tenant.id);
  });

  it('the owner of one tenant is refused on another', async () => {
    const theirs = await founder();
    const mine = await founder();
    // Their tenant in the path: the route answers "no such tenant".
    const response = await claimSlug(theirs.tenantId);
    expect(response.status).toBe(404);
    // The source itself reads their record and refuses my person for it.
    const ask = (personId: string) =>
      resolver.decide({
        capability: 'tenant.slug.claim',
        personId,
        tenantId: theirs.tenantId,
      });
    await expect(ask(mine.founder)).resolves.toEqual({
      granted: false,
      reason: 'NOT_TENANT_OWNER',
    });
    // Their founder passes the record check and stops only at the step-up.
    await expect(ask(theirs.founder)).resolves.toEqual({
      granted: false,
      reason: 'STEP_UP_REQUIRED',
    });
  });

  it('an administrator or owner label without the record is refused', async () => {
    const who = await founder();
    await labelled(who.tenantId);
    await refused(who.tenantId);
  });
});

let provisioning: ProvisioningWorld;
const saved = { ...process.env };

/**
 * A tenant provisioned by the operator (one school, no group) and a person who
 * accepted an administrator invitation there with the product's own helpers.
 * Only the bootstrap owner's acceptance writes the record; no user_roles row.
 */
async function invited(
  record: 'live' | 'ended' | 'none' = 'live',
): Promise<Founder> {
  const ownerContact = `owner-${randomUUID()}@fixture.example`;
  const tenant = await provision(provisioning, ownerContact);
  let person: string;
  if (record === 'live') {
    person = await accept(provisioning, tenant.invitation.token, ownerContact);
  } else {
    const other = `admin-${randomUUID()}@fixture.example`;
    const token = await platformInvite(provisioning, tenant, other);
    person = await accept(provisioning, token, other);
  }
  if (record === 'ended') {
    // Nothing writes an end instant yet (FR-070), so the row is added ended.
    await prisma.tenant_owner_records.create({
      data: {
        tenant_id: tenant.tenantId,
        owner_person_id: person,
        source: 'PROVISIONING_INVITATION',
        recorded_at: new Date(Date.now() - 120_000),
        ended_at: new Date(Date.now() - 60_000),
      },
    });
  }
  await stepUp(person, tenant.tenantId);
  return {
    founder: person,
    tenantId: tenant.tenantId,
    organizationId: tenant.organizationId,
  };
}

const createGroup = () =>
  ok('/organization/schools/groups', {
    name: 'Regional Group',
    intent_id: randomUUID(),
  });

async function grouped(who: Founder): Promise<Founder & { schoolId: string }> {
  const group = await createGroup();
  const owner = { ...who, organizationId: group.id };
  const school = await createSchool(owner);
  return { ...owner, schoolId: school.organization_id };
}

const rename = (organizationId: string) =>
  post(`/organization/schools/${organizationId}/name-versions`, {
    display_name: 'Renamed School',
    base_version: 0,
    intent_id: randomUUID(),
  });
const archive = (organizationId: string) =>
  post(`/organization/schools/${organizationId}/archive`, {
    reason: 'Campus closed',
    intent_id: randomUUID(),
  });
const topology = () =>
  request(app.getHttpServer()).get('/organization/school-topology');
const answer = (response: { status: number; body: { code?: string } }) => [
  response.status,
  response.body.code,
];

describe('FR-017b owner service and address recovery', () => {
  const get = (path: string) => request(app.getHttpServer()).get(path);
  const root = (who: Founder) => `/platform/tenants/${who.tenantId}`;
  const intent = () => ({ intent_id: randomUUID() });

  it('AC1 J035 J036 reviews stored terms, cancels and reads history', async () => {
    const who = await invited();
    const path = `${root(who)}/cancellations`;
    const sub = await prisma.tenant_subscription.upsert({
      where: { tenant_id: who.tenantId },
      create: { tenant_id: who.tenantId, status: 'active' },
      update: { status: 'active' },
    });
    expect((await get(path)).body.code).toBe(
      'TENANT.CANCELLATION.POLICY_UNAVAILABLE',
    );
    await prisma.tenant_cancellation_policies.create({
      data: {
        tenant_id: who.tenantId,
        version: 7,
        notice_period_days: 30,
        appeal_period_days: 14,
        reactivation_window_days: 90,
        retained_paths: [],
        source_ref: 'fixture-policy',
        state: 'approved',
        approved_by: who.founder,
        approved_at: new Date(),
        valid_from: new Date(Date.now() - 60_000),
      },
    });
    const review = await get(path).expect(200);
    expect(review.body).toMatchObject({
      tenant_id: who.tenantId,
      subscription_id: sub.id,
      policy_version: 7,
      tenant_name: expect.any(String),
      earliest_effective_at: expect.any(String),
      notice_ends_at: expect.any(String),
      appeal_ends_at: expect.any(String),
    });
    const result = await ok(path, {
      ...intent(),
      subscription_id: review.body.subscription_id,
      policy_version: review.body.policy_version,
      reason: 'Closing school',
      requested_effective_at: review.body.earliest_effective_at,
    });
    expect(result.state).toBe('scheduled');
    const history = await get(`${root(who)}/lifecycle`).expect(200);
    expect(history.body.items.length).toBeGreaterThan(0);
  });

  it('AC1 J041 J042 resumes own claims and uses the stored challenge', async () => {
    const other = await invited();
    await claimSlug(other.tenantId).expect(201);
    const who = await invited();
    const slugs = `${root(who)}/slug-claims`;
    const domains = `${root(who)}/domain-claims`;
    const slug = await claimSlug(who.tenantId).expect(201);
    expect((await get(slugs).expect(200)).body.items).toEqual([slug.body]);
    await ok(`${slugs}/${slug.body.id}/confirm`, intent());
    await ok(`${slugs}/${slug.body.id}/release`, intent());
    expect((await get(slugs)).body.items).toEqual([]);
    const claim = await ok(domains, { ...intent(), domain: 'one.example.org' });
    const page = await get(domains).expect(200);
    expect(page.body.items).toEqual([claim]);
    const path = `${domains}/${claim.id}`;
    const rotated = await ok(`${path}/rotate`, intent());
    expect(rotated.challenge_ref).not.toBe(claim.challenge_ref);
    const current = (await get(domains)).body.items[0];
    const verified = await ok(`${path}/verify`, {
      ...intent(),
      challenge_ref: current.challenge_ref,
    });
    expect(verified.state).toBe('verified');
    await ok(`${path}/remove`, { ...intent(), reason: 'Changing domain' });
    expect((await get(domains)).body.items).toEqual([]);
    await get(`${domains}?cursor=invalid`).expect(400);
  });

  it('AC2 refuses non-owner, foreign school tenant and support sessions', async () => {
    const refused = async (who: Founder, foreign = false) => {
      for (const path of [
        'cancellations',
        'lifecycle',
        'domain-claims',
        'slug-claims',
      ]) {
        const response = await get(`${root(who)}/${path}`);
        expect(response.status).toBe(
          foreign && path.endsWith('-claims') ? 404 : 403,
        );
      }
      await post(`${root(who)}/cancellations`, {
        ...intent(),
        subscription_id: randomUUID(),
        policy_version: 1,
        requested_effective_at: new Date().toISOString(),
        reason: 'Closing school',
      }).expect(403);
      await claimSlug(who.tenantId).expect(foreign ? 404 : 403);
      await post(`${root(who)}/domain-claims`, {
        ...intent(),
        domain: 'other.example.org',
      }).expect(foreign ? 404 : 403);
    };
    await refused(await invited('none'));
    const other = await invited();
    const who = await invited();
    await refused(other, true);
    // A new session of the same owner holds no step-up.
    const signedIn = acting;
    acting = { ...acting, sessionId: randomUUID() };
    await refused(who);
    acting = { ...signedIn, actorSub: randomUUID() };
    await refused(who);
  });
});

describe('FR-075a AS-R8-AC1 the invitation-path owner, with no role label', () => {
  it('holds a school_administrator grant, the record and no role label', async () => {
    const who = await invited();
    await expect(
      prisma.user_roles.count({ where: { user_id: who.founder } }),
    ).resolves.toBe(0);
    await expect(
      prisma.access_grants.count({
        where: { principal_id: who.founder, role: 'school_administrator' },
      }),
    ).resolves.toBe(1);
    await expect(ownerRows(prisma, who.tenantId)).resolves.toEqual([
      expect.objectContaining({ owner_person_id: who.founder }),
    ]);
  });

  it('renames the one provisioned school, sees it in the topology and claims names', async () => {
    const who = await invited();
    expect(answer(await rename(who.organizationId))).toEqual([201, undefined]);
    const tree = await topology();
    expect(tree.status).toBe(200);
    expect(tree.body.items).toEqual([
      expect.objectContaining({
        id: who.organizationId,
        parent_organization_id: null,
      }),
    ]);
    expect(answer(await claimSlug(who.tenantId))).toEqual([201, undefined]);
    await ok(`/platform/tenants/${who.tenantId}/domain-claims`, {
      domain: `school-${randomUUID().slice(0, 8)}.example`,
      intent_id: randomUUID(),
    });
    // The only school has no group: the archive is refused for that, not for authority.
    const archived = await archive(who.organizationId);
    expect(archived.status).toBeGreaterThanOrEqual(400);
    expect(archived.body.code).not.toBe(NOT_GRANTED);
    expect(archived.status).not.toBe(403);
  });

  it('creates, moves, transfers and archives inside a group', async () => {
    const who = await grouped(await invited());
    const to = await createSchool(who);
    const other = await createGroup();
    const staff = await staffAt(who.tenantId, who.schoolId);
    await ok('/organization/staff-transfers', {
      staff_id: staff,
      source_organization_id: who.schoolId,
      destination_organization_id: to.organization_id,
      reason: 'Staffing balance',
      intent_id: randomUUID(),
    });
    await ok(`/organization/schools/${to.organization_id}/move`, {
      destination_parent_id: other.id,
      expected_parent_id: who.organizationId,
      reason: 'Regional realignment',
      intent_id: randomUUID(),
    });
    expect((await archive(to.organization_id)).status).toBeLessThan(300);
  });
});

async function staffAt(
  tenantId: string,
  organizationId: string,
  issued?: string[],
): Promise<string> {
  // Two independently invited members: a hiring administrator cannot hire
  // themselves. Only the product route creates a staff record.
  const invite = async () => {
    const email = `member-${randomUUID()}@fixture.example`;
    const link = await platformInvite(
      provisioning,
      { tenantId, organizationId },
      email,
    );
    return accept(provisioning, link, email);
  };
  const admin = await invite();
  const userId = await invite();
  const original = acting;
  try {
    acting = { userId: admin, tenantId, sessionId: randomUUID() };
    const response = await post(`/schools/${organizationId}/staff-records`, {
      userId,
    }).set('Idempotency-Key', randomUUID());
    expect(response.status).toBe(201);
    expect(response.body.accessGranted).toBe(false);
    if (issued) {
      const service = new RoleGrantsService(prisma);
      for (const role of ['teacher', 'finance_preparer'] as const) {
        const grant = await service.issue(
          { tenantId, principalId: admin, impersonated: false },
          {
            role,
            principal_id: userId,
            organization_id: organizationId,
            intent_id: randomUUID(),
            ...(role === 'teacher'
              ? {}
              : {
                  effective_from: new Date(Date.now() + 3600000).toISOString(),
                }),
          },
        );
        issued.push(grant.id);
      }
    }
    return response.body.staffId;
  } finally {
    acting = original;
  }
}

const candidates = (organizationId: string) =>
  request(app.getHttpServer())
    .get('/organization/staff-transfers/candidates')
    .query({ organizationId });

describe('FR-017a AS-FR-017a-1 the person to transfer is chosen from a list', () => {
  it('lists the chosen school staff only, to the group founder', async () => {
    const who = await founder();
    const from = await createSchool(who);
    const to = await createSchool(who);
    const staff = await staffAt(who.tenantId, from.organization_id);
    await staffAt(who.tenantId, to.organization_id);
    const response = await candidates(from.organization_id);
    expect(response.status).toBe(200);
    expect(response.body.items.map((row: { id: string }) => row.id)).toEqual([
      staff,
    ]);
  });

  it('lists them to the invitation owner, who holds no role label', async () => {
    const who = await invited();
    const staff = await staffAt(who.tenantId, who.organizationId);
    const response = await candidates(who.organizationId);
    expect(response.status).toBe(200);
    expect(response.body.items.map((row: { id: string }) => row.id)).toEqual([
      staff,
    ]);
  });
});

describe('FR-075a AS-R8-AC2 who the owner path refuses', () => {
  // Every owner act of the schools screen, on the same guard chain.
  const statuses = async (tenantId: string, organizationId: string) => [
    (await rename(organizationId)).status,
    (await archive(organizationId)).status,
    (await topology()).status,
    (await claimSlug(tenantId)).status,
    (
      await post('/organization/schools', {
        group_root_id: organizationId,
        display_name: 'Refused',
        school_type: 'secondary',
        intent_id: randomUUID(),
      })
    ).status,
    (
      await post(`/organization/schools/${organizationId}/move`, {
        destination_parent_id: randomUUID(),
        expected_parent_id: randomUUID(),
        reason: 'Regional realignment',
        intent_id: randomUUID(),
      })
    ).status,
    (
      await post('/organization/staff-transfers', {
        staff_id: randomUUID(),
        source_organization_id: organizationId,
        destination_organization_id: randomUUID(),
        reason: 'Staffing balance',
        intent_id: randomUUID(),
      })
    ).status,
    (await candidates(organizationId)).status,
    (
      await post('/organization/schools/groups', {
        name: 'Refused',
        intent_id: randomUUID(),
      })
    ).status,
  ];
  const REFUSED = [403, 403, 403, 403, 403, 403, 403, 403, 403];

  it.each(['missing', 'expired', 'label', 'foreign'])(
    'AC1 refuses %s authority across the owner routes',
    async (kind) => {
      const who = await invited();
      if (kind === 'missing') acting.sessionId = randomUUID();
      if (kind === 'expired') await stepUp(who.founder, who.tenantId, 3600000);
      if (kind === 'label') await labelled(who.tenantId);
      if (kind === 'foreign') acting.tenantId = randomUUID();
      await expect(
        statuses(acting.tenantId, who.organizationId),
      ).resolves.toEqual(REFUSED);
    },
  );

  it('AC1 completed keys require both current proof and current ownership', async () => {
    const who = await grouped(await invited());
    const to = await createSchool(who);
    const other = await createGroup();
    const staff = await staffAt(who.tenantId, who.schoolId);
    const base = '/organization/schools';
    const acts: [string, object][] = [
      [base + '/groups', { name: 'North' }],
      [
        base,
        {
          group_root_id: who.organizationId,
          display_name: 'New school',
          school_type: 'secondary',
        },
      ],
      [
        `${base}/${who.schoolId}/name-versions`,
        { display_name: 'Renamed', base_version: 0 },
      ],
      [
        '/organization/staff-transfers',
        {
          staff_id: staff,
          source_organization_id: who.schoolId,
          destination_organization_id: to.organization_id,
          reason: 'Staffing balance',
        },
      ],
      [
        `${base}/${to.organization_id}/move`,
        {
          expected_parent_id: who.organizationId,
          destination_parent_id: other.id,
          reason: 'New region',
        },
      ],
      [`${base}/${to.organization_id}/archive`, { reason: 'Closing school' }],
    ];
    const repeats = acts.map(([path, data]) => {
      const intent = randomUUID();
      return () =>
        post(path, { ...data, intent_id: intent }).set(
          'Idempotency-Key',
          intent,
        );
    });
    for (const send of repeats) {
      const result = await send();
      expect(result.status).toBe(201);
      expect((await send()).body).toEqual(result.body);
    }
    await stepUp(who.founder, who.tenantId, 3600000);
    for (const send of repeats) expect((await send()).status).toBe(403);
    await stepUp(who.founder, who.tenantId);
    await prisma.tenant_owner_records.updateMany({
      where: { tenant_id: who.tenantId, owner_person_id: who.founder },
      data: { ended_at: new Date() },
    });
    for (const send of repeats) expect((await send()).status).toBe(403);
  });

  it('refuses an administrator who is not the owner', async () => {
    const who = await invited('none');
    await expect(statuses(who.tenantId, who.organizationId)).resolves.toEqual(
      REFUSED,
    );
  });

  it('refuses once the record has ended', async () => {
    const who = await invited('ended');
    await expect(statuses(who.tenantId, who.organizationId)).resolves.toEqual(
      REFUSED,
    );
  });

  it('refuses an impersonated session of the owner', async () => {
    const who = await invited();
    acting = { ...acting, actorSub: randomUUID() };
    await expect(statuses(who.tenantId, who.organizationId)).resolves.toEqual(
      REFUSED,
    );
  });

  it("answers another tenant's id, in the path or the body, like an unknown one", async () => {
    const theirs = await grouped(await invited());
    const theirStaff = await staffAt(theirs.tenantId, theirs.schoolId);
    const mine = await grouped(await invited());
    const second = await createSchool(mine);
    const myStaff = await staffAt(mine.tenantId, mine.schoolId);

    const create = (groupRootId: string) =>
      post('/organization/schools', {
        group_root_id: groupRootId,
        display_name: 'Elsewhere',
        school_type: 'secondary',
        intent_id: randomUUID(),
      });
    const move = (destination: string) =>
      post(`/organization/schools/${mine.schoolId}/move`, {
        destination_parent_id: destination,
        expected_parent_id: mine.organizationId,
        reason: 'Regional realignment',
        intent_id: randomUUID(),
      });
    const transfer = (staffId: string, source: string, destination: string) =>
      post('/organization/staff-transfers', {
        staff_id: staffId,
        source_organization_id: source,
        destination_organization_id: destination,
        reason: 'Staffing balance',
        intent_id: randomUUID(),
      });
    const both = async (
      send: (id: string) => ReturnType<typeof post>,
      foreignId: string,
    ) => {
      const foreign = answer(await send(foreignId));
      const unknown = answer(await send(randomUUID()));
      expect(foreign).toEqual(unknown);
      expect(foreign[0]).toBeGreaterThanOrEqual(400);
    };
    await both(rename, theirs.schoolId);
    await both(archive, theirs.schoolId);
    await both(create, theirs.organizationId);
    await both(move, theirs.organizationId);
    await both(
      (id) => transfer(id, mine.schoolId, second.organization_id),
      theirStaff,
    );
    await both(
      (id) => transfer(myStaff, id, second.organization_id),
      theirs.schoolId,
    );
    await both((id) => transfer(myStaff, mine.schoolId, id), theirs.schoolId);
    const foreignList = await candidates(theirs.schoolId);
    const unknownList = await candidates(randomUUID());
    expect(answer(foreignList)).toEqual(answer(unknownList));
    expect(foreignList.status).toBe(404);
    await both(claimSlug, theirs.tenantId);
    await expect(
      prisma.organizations.findFirst({
        where: { id: theirs.schoolId, tenant_id: theirs.tenantId },
        select: { archived_at: true, parent_organization_id: true },
      }),
    ).resolves.toEqual({
      archived_at: null,
      parent_organization_id: theirs.organizationId,
    });
    await expect(
      prisma.staff.findFirst({
        where: { id: theirStaff, tenant_id: theirs.tenantId },
        select: { organization_id: true },
      }),
    ).resolves.toEqual({ organization_id: theirs.schoolId });
  });
});
