/**
 * Feature 30 FR-042 / FR-070 (AS-R5-AC3, AC4): the tenant-owner routes over the
 * record a real sign-up writes. The role-grants module's own providers, the
 * lifecycle authority, the real controllers and services run over the replayed
 * migration chain; the BFF session, the enrolled factor and the domain proof
 * provider are stand-ins.
 */
import { randomUUID } from 'node:crypto';
import { Logger, type Provider } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SetupType } from '../../organization/dto/initialize-org.dto';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { DomainClaimService } from '../../platform/tenant-lifecycle/domain-claim.service';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import { SlugClaimService } from '../../platform/tenant-lifecycle/slug-claim.service';
import { FakeDomainProof } from '../../platform/tenant-lifecycle/testing/domain-proof.fake';
import { PlatformTenantsService } from '../../platform/platform-tenants.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../../release-authority/testing/release-authority-pglite.fixtures';
import { LifecycleTimelineController } from '../../tenancy-lifecycle/lifecycle-timeline.controller';
import { LifecycleTimelineService } from '../../tenancy-lifecycle/lifecycle-timeline.service';
import { SchoolArchiveController } from '../../tenancy-lifecycle/school-archive.controller';
import { SchoolArchiveService } from '../../tenancy-lifecycle/school-archive.service';
import { SchoolCreateController } from '../../tenancy-lifecycle/school-create.controller';
import { SchoolCreateService } from '../../tenancy-lifecycle/school-create.service';
import { SchoolMoveController } from '../../tenancy-lifecycle/school-move.controller';
import { SchoolMoveService } from '../../tenancy-lifecycle/school-move.service';
import { SchoolRenameController } from '../../tenancy-lifecycle/school-rename.controller';
import { SchoolRenameService } from '../../tenancy-lifecycle/school-rename.service';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { StaffTransferController } from '../../tenancy-lifecycle/staff-transfer.controller';
import { StaffTransferService } from '../../tenancy-lifecycle/staff-transfer.service';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import { UnconfiguredTenantBillingStop } from '../../tenancy-lifecycle/tenant-cancellation.helper';
import { TenantCancellationService } from '../../tenancy-lifecycle/tenant-cancellation.service';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { RoleGrantTenancyLifecycleGrants } from './role-grant-module-adapters';
import { RoleGrantsModule } from './role-grants.module';
import { RoleGrantsService } from './role-grants.service';
import {
  providerSubject,
  signUp,
  startWholeChain,
  type SignedUp,
} from './testing/tenant-owner.spec-helper';

jest.setTimeout(180_000);

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const REFUSED = { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' };

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let authority: TenancyLifecycleAuthority;
let elevations: SessionElevationStore;
/** The session the BFF intake would have admitted for the next request. */
let acting = { userId: '', tenantId: '', sessionId: '' };

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  db = await startWholeChain();
  prisma = db.prisma;
  elevations = new SessionElevationStore(prisma);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({ binding: { ...acting, generation: 1 } }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: () =>
          Promise.resolve([{ providerFactorId: 'f1', factorVersion: 1 }]),
      } as never,
      elevations,
    }),
  };
  const providers = (
    Reflect.getMetadata('providers', RoleGrantsModule) as Provider[]
  ).filter((provider) => provider !== RoleGrantsService);
  const module = await Test.createTestingModule({
    providers: [
      ...providers,
      { provide: PrismaService, useValue: prisma },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
    ],
  }).compile();
  authority = new TenancyLifecycleAuthority(
    module.get(RoleGrantTenancyLifecycleGrants),
    new SessionElevationTenancyLifecycleStepUp(runtime as never),
  );
});
afterAll(async () => {
  await db.stop();
  jest.restoreAllMocks();
});

/** A request of this person in this tenant, after the lifecycle step-up. */
async function steppedUp(userId: string, tenantId: string) {
  acting = { userId, tenantId, sessionId: randomUUID() };
  await elevations.grant(
    {
      tenantId,
      userId,
      sessionId: acting.sessionId,
      sessionGeneration: 1,
    },
    'TENANT_LIFECYCLE',
    { id: 'f1', version: 1 },
    'PASSWORD_TOTP',
    Date.now() - 1000,
  );
  return {
    __bff: true,
    user: { sub: userId, userId, tenant_id: tenantId },
    organizationScope: { tenantWide: true, organizationIds: [] },
    headers: {},
  } as never;
}

async function founderOfGroup() {
  const made = await signUp(prisma, { setupType: SetupType.GROUP });
  return { ...made, request: await steppedUp(made.founder, made.tenantId) };
}
type Founder = SignedUp & { request: never };

function createSchool(who: Founder) {
  return new SchoolCreateController(
    authority,
    new SchoolCreateService(prisma),
  ).create(
    {
      group_root_id: who.organizationId,
      display_name: `School ${randomUUID().slice(0, 8)}`,
      school_type: 'secondary',
      intent_id: randomUUID(),
    } as never,
    who.request,
  );
}

const slugs = () =>
  new SlugClaimController(authority, new SlugClaimService(prisma));
const cancellations = () =>
  new TenantCancellationController(
    authority,
    new TenantCancellationService(prisma, new UnconfiguredTenantBillingStop()),
  );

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
  return cancellations().cancel(
    who.tenantId,
    {
      subscription_id: subscription.id,
      policy_version: 1,
      requested_effective_at: new Date().toISOString(),
      reason: 'Closing the institution',
      intent_id: randomUUID(),
    } as never,
    who.request,
  );
}

describe('FR-042 AS-R5-AC4 the founder recorded by sign-up', () => {
  it('J039 school.create: stores the new school', async () => {
    const who = await founderOfGroup();
    const made = await createSchool(who);
    await expect(
      prisma.schools.count({
        where: { id: made.school_id, tenant_id: who.tenantId },
      }),
    ).resolves.toBe(1);
  });

  it('J033 school.rename: stores the new name', async () => {
    const who = await founderOfGroup();
    const school = await createSchool(who);
    await new SchoolRenameController(
      authority,
      new SchoolRenameService(prisma),
    ).rename(
      school.organization_id,
      {
        display_name: 'Renamed School',
        base_version: 0,
        intent_id: randomUUID(),
      } as never,
      who.request,
    );
    await expect(
      prisma.organizations.findFirst({
        where: { id: school.organization_id, tenant_id: who.tenantId },
        select: { name: true },
      }),
    ).resolves.toEqual({ name: 'Renamed School' });
  });

  it('J040 school.archive: archives the school', async () => {
    const who = await founderOfGroup();
    const school = await createSchool(who);
    await new SchoolArchiveController(
      authority,
      new SchoolArchiveService(prisma),
    ).archive(
      school.organization_id,
      { reason: 'Campus closed', intent_id: randomUUID() } as never,
      who.request,
    );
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
    const who = await founderOfGroup();
    const school = await createSchool(who);
    const other = await prisma.organizations.create({
      data: {
        tenant_id: who.tenantId,
        name: 'Second Group',
        type: 'group',
        is_active: true,
      },
    });
    await new SchoolMoveController(
      authority,
      new SchoolMoveService(prisma),
    ).move(
      school.organization_id,
      {
        destination_parent_id: other.id,
        expected_parent_id: who.organizationId,
        reason: 'Regional realignment',
        intent_id: randomUUID(),
      } as never,
      who.request,
    );
    await expect(
      prisma.organizations.findFirst({
        where: { id: school.organization_id, tenant_id: who.tenantId },
        select: { parent_organization_id: true },
      }),
    ).resolves.toEqual({ parent_organization_id: other.id });
  });

  it('J038 staff.school.transfer: moves the staff member', async () => {
    const who = await founderOfGroup();
    const from = await createSchool(who);
    const to = await createSchool(who);
    const person = await providerSubject(prisma);
    await prisma.public_users.create({
      data: {
        id: person.id,
        tenant_id: who.tenantId,
        email: person.email,
        first_name: 'Fixture',
        last_name: 'Teacher',
      },
    });
    const staff = await prisma.staff.create({
      data: {
        tenant_id: who.tenantId,
        organization_id: from.organization_id,
        user_id: person.id,
        staff_number: 'F-1',
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'female',
        phone: '0700000000',
        hire_date: new Date('2026-01-05'),
      },
    });
    await new StaffTransferController(
      authority,
      new StaffTransferService(prisma),
    ).transfer(
      {
        staff_id: staff.id,
        source_organization_id: from.organization_id,
        destination_organization_id: to.organization_id,
        reason: 'Staffing balance',
        intent_id: randomUUID(),
      } as never,
      who.request,
    );
    await expect(
      prisma.staff.findFirst({
        where: { id: staff.id, tenant_id: who.tenantId },
        select: { organization_id: true },
      }),
    ).resolves.toEqual({ organization_id: to.organization_id });
  });

  it('J041 tenant.slug.claim: reserves the slug', async () => {
    const who = await founderOfGroup();
    const slug = `claim-${randomUUID().slice(0, 8)}`;
    await expect(
      slugs().reserve(
        who.tenantId,
        { slug, intent_id: randomUUID() } as never,
        who.request,
      ),
    ).resolves.toMatchObject({ slug, state: 'reserved' });
  });

  it('J042 tenant.domain.claim: records the claim and its challenge', async () => {
    const who = await founderOfGroup();
    const controller = new DomainClaimController(
      authority,
      new DomainClaimService(prisma, new FakeDomainProof()),
    );
    const domain = `school-${randomUUID().slice(0, 8)}.example`;
    const claim = await controller.request(
      who.tenantId,
      { domain, intent_id: randomUUID() } as never,
      who.request,
    );
    expect(claim).toMatchObject({ domain, state: 'pending' });
    expect(claim.challenge_ref).toEqual(expect.any(String));
  });

  it('J035 tenant.cancel: records the cancellation', async () => {
    const who = await founderOfGroup();
    await expect(cancel(who)).resolves.toMatchObject({
      tenant_id: who.tenantId,
      state: 'scheduled',
    });
  });

  it('J036 tenant.lifecycle.read: answers the recorded events', async () => {
    const who = await founderOfGroup();
    await cancel(who);
    const page = await new LifecycleTimelineController(
      authority,
      new LifecycleTimelineService(prisma),
    ).list(who.tenantId, {} as never, who.request);
    expect(page.items.length).toBeGreaterThan(0);
  });
});

describe('FR-070 AS-R5-AC3 who is refused', () => {
  const reserve = (tenantId: string, request: never) =>
    slugs().reserve(
      tenantId,
      {
        slug: `claim-${randomUUID().slice(0, 8)}`,
        intent_id: randomUUID(),
      } as never,
      request,
    );

  /** A member of the tenant holding the owner and administrator labels. */
  async function labelled(tenantId: string) {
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
    for (const role of ['owner', 'admin']) {
      await prisma.user_roles.create({
        data: { user_id: person.id, tenant_id: tenantId, role },
      });
    }
    return steppedUp(person.id, tenantId);
  }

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
    const request = await labelled(tenant.id);
    await expect(reserve(tenant.id, request)).rejects.toMatchObject(REFUSED);
  });

  it('the owner of one tenant is refused on another', async () => {
    const theirs = await founderOfGroup();
    const mine = await founderOfGroup();
    // Their tenant in the path: the route answers "no such tenant".
    await expect(reserve(theirs.tenantId, mine.request)).rejects.toMatchObject({
      code: 'TENANT.NOT_FOUND',
    });
    // Even a stepped-up session naming their tenant: the record refuses.
    const forged = await steppedUp(mine.founder, theirs.tenantId);
    await expect(reserve(theirs.tenantId, forged)).rejects.toMatchObject(
      REFUSED,
    );
    await expect(
      prisma.tenant_slug_claims.count({
        where: { tenant_id: theirs.tenantId, claimed_by: mine.founder },
      }),
    ).resolves.toBe(0);
  });

  it('an administrator or owner label without the record is refused', async () => {
    const who = await founderOfGroup();
    const request = await labelled(who.tenantId);
    await expect(reserve(who.tenantId, request)).rejects.toMatchObject(
      REFUSED,
    );
  });
});
