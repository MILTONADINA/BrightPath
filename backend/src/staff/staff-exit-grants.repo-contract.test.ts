/**
 * FR-019 (features/feature-30-principal-capabilities.md): a staff exit and a
 * user deprovision end the person's access grants at the schools left, not
 * only their role rows. The production helpers and the real capability guard
 * run through the real Prisma client against an in-process PostgreSQL holding
 * every committed migration. It reads supabase/ outside backend/, so it is a
 * *.repo-contract.test.ts (gate [84], jest.repo-contract.config.js).
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { type ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { deprovisionProfile } from '../users/users-deprovision.helper';
import {
  fenceStaffExit,
  processDueStaffExits,
  scheduleStaffExit,
} from './staff-offboarding.helper';
import { scheduleExitFence } from '../auth/principal-access-admin.helper';
import { offboardStaff } from './staff-offboarding-exit-report.helper';
import { assertExitFenceable } from './employment-exit-fence.helper';
import { runExitFence } from '../auth/principal-exit-fence.helper';
import { grantKey } from '../auth/principal-capabilities.helper';

jest.setTimeout(180_000);
const saved = { ...process.env };
const root = resolve(__dirname, '../../..');

const CAPABILITY = 'BP-ATTENDANCE-CAPTURE-001';
const DAY = 86_400_000;

let db: ReleaseAuthorityDb;
let ban: jest.Mock;
let supabase: SupabaseClient;

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
});
afterAll(async () => {
  await db.stop();
  process.env = { ...saved };
  jest.restoreAllMocks();
});
beforeEach(() => {
  ban = jest.fn().mockResolvedValue({ error: null });
  supabase = {
    auth: { admin: { updateUserById: ban } },
  } as never;
});

interface School {
  tenant: string;
  id: string;
}

async function tenant(): Promise<string> {
  const id = randomUUID();
  await db.prisma.tenants.create({
    data: {
      id,
      name: 'Synthetic',
      type: 'school',
      slug: `t-${id}`,
      country_code: 'KE',
    },
  });
  return id;
}

async function school(tenantId: string): Promise<School> {
  const id = randomUUID();
  await db.prisma.$executeRaw`
    WITH orgs AS (
      INSERT INTO public.organizations(id, tenant_id, name, type)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${`School ${id}`}, 'school')
      RETURNING id, tenant_id, name)
    INSERT INTO public.schools(tenant_id, organization_id, name)
    SELECT tenant_id, id, name FROM orgs`;
  return { tenant: tenantId, id };
}

/**
 * INV-AUTHZ-355: a platform operator has no tenant and holds a live grant; a
 * school account holding the row is not one.
 */
async function operatorPerson(): Promise<string> {
  const id = await person(null);
  await platformOperator(id);
  return id;
}

async function person(home: string | null): Promise<string> {
  const id = randomUUID();
  await db.prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
  await db.prisma.public_users.create({
    data: {
      id,
      tenant_id: home,
      email: `${id}@example.test`,
      first_name: 'Synthetic',
      last_name: 'Person',
    },
  });
  await db.prisma.profiles.create({
    data: {
      id,
      tenant_id: home,
      full_name: 'Synthetic Person',
      email: `${id}@example.test`,
    },
  });
  return id;
}

async function role(
  userId: string,
  at: { tenant: string; id: string | null },
  name = 'teacher',
): Promise<void> {
  await db.prisma.user_roles.create({
    data: {
      user_id: userId,
      tenant_id: at.tenant,
      organization_id: at.id,
      role: name,
    },
  });
}

interface GrantOptions {
  role?: string | null;
  operations?: string[];
  scheduled?: boolean;
  tenantScope?: boolean;
  alreadyRevoked?: boolean;
}

async function grant(
  principal: string,
  at: School,
  options: GrantOptions = {},
): Promise<string> {
  const grantRole = options.role === undefined ? 'teacher' : options.role;
  const row = await db.prisma.access_grants.create({
    data: {
      tenant_id: at.tenant,
      scope_kind: options.tenantScope ? 'TENANT' : 'SCHOOL',
      organization_id: options.tenantScope ? null : at.id,
      principal_id: principal,
      role: grantRole,
      operations: options.operations ?? [CAPABILITY],
      granted_by: randomUUID(),
      effective_from: new Date(Date.now() + (options.scheduled ? DAY : -DAY)),
      status: 'ACTIVE',
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID(),
    },
    select: { id: true },
  });
  if (options.alreadyRevoked) {
    await db.prisma.access_grant_revocations.create({
      data: {
        tenant_id: at.tenant,
        organization_id: at.id,
        grant_id: row.id,
        revoked_by: randomUUID(),
        revoked_at: new Date(),
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
      },
    });
  }
  return row.id;
}

/** Grants of one person that are live or scheduled (not ended) at a scope. */
async function openGrants(
  principal: string,
  tenantId: string,
  organizationId: string | null,
): Promise<string[]> {
  const rows = await db.prisma.$queryRaw<Array<{ id: string }>>`
    SELECT g.id FROM public.access_grants g
     WHERE g.principal_id = ${principal}::uuid
       AND g.tenant_id = ${tenantId}::uuid
       AND g.organization_id IS NOT DISTINCT FROM ${organizationId}::uuid
       AND g.status = 'ACTIVE'
       AND (g.effective_to IS NULL OR g.effective_to > now())
       AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
             WHERE r.tenant_id = g.tenant_id AND r.grant_id = g.id)
     ORDER BY g.id`;
  return rows.map((r) => r.id);
}

async function untouched(grantId: string): Promise<boolean> {
  const row = await db.prisma.access_grants.findFirst({
    where: { id: grantId },
    select: { status: true, version: true, effective_to: true },
  });
  const facts = await db.prisma.access_grant_revocations.count({
    where: { grant_id: grantId },
  });
  return (
    row?.status === 'ACTIVE' &&
    row.version === 1 &&
    row.effective_to === null &&
    facts === 0
  );
}

async function platformOperator(principal: string): Promise<void> {
  await db.prisma.access_grants.create({
    data: {
      scope_kind: 'PLATFORM',
      principal_id: principal,
      role: 'platform_operator',
      operations: ['platform.operate'],
      granted_by: randomUUID(),
      effective_from: new Date(Date.now() - DAY),
      status: 'ACTIVE',
      intent_id: randomUUID(),
      request_digest: 'e'.repeat(64),
      grant_key: randomUUID(),
    },
  });
}

/** The real guard, asked for a teacher capability at one named school. */
async function guardAdmits(principal: string, at: School): Promise<boolean> {
  class Probe {
    @SchoolCapability(CAPABILITY)
    capture(): void {}
  }
  const request = {
    user: { sub: principal, tenant_id: at.tenant },
    headers: {},
    query: {},
    params: {},
    body: { organization_id: at.id },
  };
  const context = {
    getHandler: () => Probe.prototype.capture,
    getClass: () => Probe,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never as ExecutionContext;
  try {
    return await new SchoolCapabilityGuard(
      new Reflector(),
      db.prisma,
    ).canActivate(context);
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 403 || status === 404) return false;
    throw error;
  }
}

async function admin(tenantId: string, schoolId: string | null) {
  const id = await person(tenantId);
  await role(id, { tenant: tenantId, id: schoolId }, 'admin');
  return id;
}

/** A staff record with an active employment and a due scheduled exit. */
async function dueExit(
  userId: string,
  at: School,
  actorId: string,
): Promise<{ transitionId: string; staffId: string }> {
  const staffId = randomUUID();
  await db.prisma.staff.create({
    data: {
      id: staffId,
      tenant_id: at.tenant,
      organization_id: at.id,
      user_id: userId,
      staff_number: staffId.slice(0, 18),
      employee_type: 'teaching',
      designation: 'Teacher',
      gender: 'female',
      phone: '+254700000000',
      hire_date: new Date('2024-01-01'),
    },
  });
  const employment = await db.prisma.hr_employments.create({
    data: {
      tenant_id: at.tenant,
      organization_id: at.id,
      staff_id: staffId,
      status: 'active',
      effective_from: new Date('2024-01-01'),
      current_version: 1,
      intent_id: randomUUID(),
      created_by: actorId,
    },
  });
  const transition = await db.prisma.hr_exit_transitions.create({
    data: {
      tenant_id: at.tenant,
      organization_id: at.id,
      employment_id: employment.id,
      intent_id: randomUUID(),
      effective_at: new Date(Date.now() - 60_000),
      state: 'scheduled',
      reason: 'Resigned',
      actor_id: actorId,
    },
  });
  return { transitionId: transition.id, staffId };
}

const factCount = (tenantId: string) =>
  db.prisma.access_grant_revocations.count({ where: { tenant_id: tenantId } });

const profile = (id: string) =>
  db.prisma.profiles.findFirst({
    where: { id },
    select: { tenant_id: true, status: true },
  });

const fence = (tenantId: string, transitionId: string) =>
  fenceStaffExit(db.prisma, supabase, tenantId, transitionId);

/**
 * The real client and the real transaction, with the revocation-fact insert
 * failing: everything already written must roll back. The fault is raised at
 * the delegate because the PGlite socket server cannot recover its protocol
 * stream after a statement error inside a transaction.
 */
function refusingRevocations(): typeof db.prisma {
  const refusing = (tx: object) =>
    new Proxy(tx, {
      get(target, property) {
        const value = Reflect.get(target, property) as object;
        if (property !== 'access_grant_revocations') return value;
        return new Proxy(value, {
          get(delegate, method) {
            if (method === 'createMany') {
              return () => Promise.reject(new Error('fr019 injected'));
            }
            return Reflect.get(delegate, method) as unknown;
          },
        });
      },
    });
  return {
    $transaction: (work: (tx: object) => Promise<unknown>, options: object) =>
      db.prisma.$transaction((tx) => work(refusing(tx)), options),
  } as never;
}

/** A leaver with roles and grants at school A, school B and another tenant. */
async function leaver() {
  const t1 = await tenant();
  const t2 = await tenant();
  const a = await school(t1);
  const b = await school(t1);
  const other = await school(t2);
  const user = await person(t1);
  // One role name per tenant (uq_user_roles_user_role_tenant).
  await role(user, a);
  await role(user, b, 'librarian');
  await role(user, other);
  return {
    t1,
    t2,
    a,
    b,
    other,
    user,
    liveA: await grant(user, a),
    scheduledA: await grant(user, a, { scheduled: true }),
    revokedA: await grant(user, a, { alreadyRevoked: true }),
    operationA: await grant(user, a, {
      role: null,
      operations: ['files.read', 'payroll.payslip.read-own'],
    }),
    scheduledOperationA: await grant(user, a, {
      role: null,
      operations: ['files.read'],
      scheduled: true,
    }),
    liveB: await grant(user, b),
    liveOther: await grant(user, other),
  };
}

/** Exactly the preserved payslip operation may remain open at the school left. */
async function expectOnlyPreservedAt(user: string, at: School): Promise<void> {
  const open = await openGrants(user, at.tenant, at.id);
  const rows = await db.prisma.access_grants.findMany({
    where: { id: { in: open } },
    select: { operations: true },
  });
  expect(rows.map((r) => r.operations)).toEqual([['payroll.payslip.read-own']]);
}

describe('FR-019 a staff exit ends the grants at the school left', () => {
  it('ends live and scheduled grants there, leaves every other grant, and the guard refuses', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, x.a.id);
    const { transitionId } = await dueExit(x.user, x.a, actor);
    expect(await guardAdmits(x.user, x.a)).toBe(true);

    await expect(fence(x.t1, transitionId)).resolves.toMatchObject({
      state: 'effected',
    });

    await expectOnlyPreservedAt(x.user, x.a);
    expect(await guardAdmits(x.user, x.a)).toBe(false);
    expect(await guardAdmits(x.user, x.b)).toBe(true);
    expect(await untouched(x.liveB)).toBe(true);
    expect(await untouched(x.liveOther)).toBe(true);
    // Role grants end by an appended fact; the grant row is not rewritten.
    for (const id of [x.liveA, x.scheduledA]) {
      const row = await db.prisma.access_grants.findFirstOrThrow({
        where: { id },
        select: { status: true, version: true },
      });
      expect(row).toEqual({ status: 'ACTIVE', version: 1 });
      expect(
        await db.prisma.access_grant_revocations.count({
          where: { grant_id: id, revoked_by: actor, organization_id: x.a.id },
        }),
      ).toBe(1);
      expect(
        await db.prisma.access_grant_events.count({
          where: { grant_id: id, kind: 'REVOKED', tenant_id: x.t1 },
        }),
      ).toBe(1);
    }
    expect(ban).not.toHaveBeenCalled();
    expect((await profile(x.user))?.status).not.toBe('archived');
  });

  it('is safe to run twice', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, x.a.id);
    const { transitionId } = await dueExit(x.user, x.a, actor);
    await fence(x.t1, transitionId);
    const facts = await factCount(x.t1);
    // The one seeded fact plus the live and the scheduled role grant.
    expect(facts).toBe(3);
    const events = await db.prisma.access_grant_events.count({
      where: { tenant_id: x.t1 },
    });

    await expect(fence(x.t1, transitionId)).resolves.toMatchObject({
      state: 'effected',
      grantsFenced: 0,
    });
    expect(await factCount(x.t1)).toBe(facts);
    expect(
      await db.prisma.access_grant_events.count({
        where: { tenant_id: x.t1 },
      }),
    ).toBe(events);
  });

  it('fails the whole exit when a revocation cannot be written', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, x.a.id);
    const { transitionId } = await dueExit(x.user, x.a, actor);
    await expect(
      fenceStaffExit(refusingRevocations(), supabase, x.t1, transitionId),
    ).rejects.toThrow(/fr019 injected/);

    const transition = await db.prisma.hr_exit_transitions.findFirstOrThrow({
      where: { id: transitionId },
      select: { state: true },
    });
    expect(transition.state).toBe('scheduled');
    expect(
      await db.prisma.user_roles.count({
        where: { user_id: x.user, organization_id: x.a.id },
      }),
    ).toBe(1);
    expect(await untouched(x.liveA)).toBe(true);
    // The operation grant transitions rolled back with the facts.
    expect(await untouched(x.operationA)).toBe(true);
  });

  it('a person with no role elsewhere is still disabled, with every grant ended', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    await grant(user, a);
    await db.prisma.user_sessions.create({
      data: {
        user_id: user,
        tenant_id: t,
        session_token: randomUUID(),
        expires_at: new Date(Date.now() + DAY),
      },
    });
    const { transitionId } = await dueExit(user, a, await admin(t, null));

    await fence(t, transitionId);

    expect(await openGrants(user, t, a.id)).toEqual([]);
    expect((await profile(user))?.status).toBe('archived');
    expect(ban).toHaveBeenCalledTimes(1);
    expect(
      await db.prisma.user_sessions.count({
        where: { user_id: user, is_active: true },
      }),
    ).toBe(0);
  });

  it('a preserved payslip grant survives the exit and keeps the identity', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    const payslip = await grant(user, a, {
      role: null,
      operations: ['payroll.payslip.read-own'],
    });
    const { transitionId } = await dueExit(user, a, await admin(t, null));

    await fence(t, transitionId);

    expect(await untouched(payslip)).toBe(true);
    expect(await profile(user)).toMatchObject({ status: 'active' });
    expect(ban).not.toHaveBeenCalled();
  });

  it('a grant held only in the grant store elsewhere keeps the identity', async () => {
    const t = await tenant();
    const elsewhere = await school(await tenant());
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    const survivor = await grant(user, elsewhere);
    const { transitionId } = await dueExit(user, a, await admin(t, a.id));

    await fence(t, transitionId);

    expect(ban).not.toHaveBeenCalled();
    expect((await profile(user))?.status).not.toBe('archived');
    expect(await untouched(survivor)).toBe(true);
    expect(await guardAdmits(user, elsewhere)).toBe(true);
  });

  it('a tenant-wide actor also ends the TENANT-scope grants', async () => {
    const t = await tenant();
    const a = await school(t);
    const b = await school(t);
    const user = await person(t);
    await role(user, a);
    const tenantWideGrant = await grant(user, a, {
      role: null,
      operations: ['files.read'],
      tenantScope: true,
    });
    const atB = await grant(user, b);
    const { transitionId } = await dueExit(user, a, await admin(t, null));

    await fence(t, transitionId);

    expect(await openGrants(user, t, null)).not.toContain(tenantWideGrant);
    expect(await openGrants(user, t, null)).toEqual([]);
    expect(await untouched(atB)).toBe(true);
  });

  it('refuses the exit of the last current school administrator, changing nothing', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    const only = await grant(user, a, { role: 'school_administrator' });
    const { transitionId } = await dueExit(user, a, await admin(t, null));

    await expect(fence(t, transitionId)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.LAST_ADMINISTRATOR',
    });
    expect(await untouched(only)).toBe(true);
    expect(await db.prisma.user_roles.count({ where: { user_id: user } })).toBe(
      1,
    );

    const successor = await person(t);
    await grant(successor, a, { role: 'school_administrator' });
    // Only a grantor of the role may end it: the recording admin is made one.
    // The exit also asks its recorder for the school, as a role row does.
    const operator = await operatorPerson();
    await role(operator, { tenant: t, id: null }, 'admin');
    await db.prisma.hr_exit_transitions.update({
      where: { id: transitionId },
      data: { actor_id: operator },
    });
    await fence(t, transitionId);
    expect(await openGrants(user, t, a.id)).toEqual([]);
  });

  it('refuses before recording an exit that would end a school_administrator grant the actor may not revoke', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    await grant(user, a, { role: 'school_administrator' });
    await grant(await person(t), a, { role: 'school_administrator' });
    const actor = await admin(t, null);
    const { staffId } = await dueExit(user, a, actor);

    await expect(
      db.prisma.$transaction((tx) =>
        assertExitFenceable(tx, {
          tenantId: t,
          actorUserId: actor,
          scope: { tenantWide: true, organizationIds: [] },
          intentId: randomUUID(),
          staff: { id: staffId, organization_id: a.id, user_id: user },
        }),
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
  });

  it('refuses the last administrator before an exit is recorded (FR-008 preflight)', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    await grant(user, a, { role: 'school_administrator' });
    const actor = await admin(t, null);
    const { staffId } = await dueExit(user, a, actor);

    await expect(
      db.prisma.$transaction((tx) =>
        assertExitFenceable(tx, {
          tenantId: t,
          actorUserId: actor,
          scope: { tenantWide: true, organizationIds: [] },
          intentId: randomUUID(),
          staff: { id: staffId, organization_id: a.id, user_id: user },
        }),
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.LAST_ADMINISTRATOR' });
  });

  it('the immediate offboarding path ends the grants at that school too', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, x.a.id);
    const { staffId } = await dueExit(x.user, x.a, actor);

    await offboardStaff(
      db.prisma,
      supabase,
      { id: staffId, user_id: x.user, organization_id: x.a.id },
      x.t1,
      actor,
    );

    await expectOnlyPreservedAt(x.user, x.a);
    expect(await guardAdmits(x.user, x.a)).toBe(false);
    expect(await untouched(x.liveB)).toBe(true);
    expect(await untouched(x.liveOther)).toBe(true);
  });
});

/** A leaver who is the school's one current administrator. */
async function onlyAdministrator() {
  const t = await tenant();
  const a = await school(t);
  const user = await person(t);
  await role(user, a);
  const only = await grant(user, a, { role: 'school_administrator' });
  return { t, a, user, only };
}

const PAYSLIP = 'payroll.payslip.read-own';

interface Held {
  operations: string[];
  from?: number;
  to?: number | null;
  tenantScope?: boolean;
}

/** An operation grant under the key the issue path gives it. */
async function held(
  principal: string,
  at: School,
  options: Held,
): Promise<string> {
  const scope_kind = options.tenantScope ? 'TENANT' : 'SCHOOL';
  const organization_id = options.tenantScope ? null : at.id;
  const row = await db.prisma.access_grants.create({
    data: {
      tenant_id: at.tenant,
      scope_kind,
      organization_id,
      principal_id: principal,
      role: null,
      operations: options.operations,
      granted_by: randomUUID(),
      effective_from: new Date(Date.now() + (options.from ?? -1) * DAY),
      effective_to:
        options.to == null ? null : new Date(Date.now() + options.to * DAY),
      status: 'ACTIVE',
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: grantKey(principal, {
        scope_kind,
        organization_id,
        operations: options.operations,
        purposes: [],
        forbidden_purposes: [],
        mfa_condition: 'NONE',
      } as never),
    },
    select: { id: true },
  });
  return row.id;
}

/** The rows that can still admit the person, and what each one gives. */
function unended(principal: string) {
  return db.prisma.access_grants.findMany({
    where: {
      principal_id: principal,
      status: 'ACTIVE',
      OR: [{ effective_to: null }, { effective_to: { gt: new Date() } }],
    },
    select: { operations: true, effective_from: true, effective_to: true },
    orderBy: { effective_from: 'asc' },
  });
}

/** A scheduled-exit fence that is due, with the two items it acts on. */
async function dueFence(principal: string, at: School) {
  const fence = {
    id: randomUUID(),
    tenant_id: at.tenant,
    organization_id: at.id,
    principal_id: principal,
    created_by: await person(at.tenant),
    effective_at: new Date(Date.now() - 1000),
  };
  await db.prisma.access_exit_fences.create({
    data: {
      ...fence,
      status: 'SCHEDULED',
      intent_id: randomUUID(),
      request_digest: 'c'.repeat(64),
    },
  });
  await db.prisma.access_exit_work_items.createMany({
    data: ['GRANTS', 'SESSIONS'].map((kind) => ({
      tenant_id: at.tenant,
      organization_id: at.id,
      fence_id: fence.id,
      kind,
      state: 'PENDING',
    })),
  });
  return fence;
}

describe('FR-036 grants that narrow to one preserved set end as one', () => {
  it.each<[string, Held[]]>([
    [
      'a live and a scheduled grant',
      [
        { operations: [PAYSLIP, CAPABILITY] },
        { operations: [PAYSLIP, 'files.read'], from: 1 },
      ],
    ],
    [
      'two live grants',
      [
        { operations: [PAYSLIP, CAPABILITY] },
        { operations: [PAYSLIP, 'files.read'], to: 30 },
      ],
    ],
    [
      'a mixed grant beside a preserved-only grant',
      [{ operations: [PAYSLIP] }, { operations: [PAYSLIP, CAPABILITY] }],
    ],
    [
      'a mixed grant beside a preserved-only grant that is over',
      [
        { operations: [PAYSLIP], from: -9, to: -2 },
        { operations: [PAYSLIP, CAPABILITY] },
      ],
    ],
    [
      'a mixed grant beside a preserved-only grant not started',
      [
        { operations: [PAYSLIP], from: 5 },
        { operations: [PAYSLIP, CAPABILITY] },
      ],
    ],
  ])(
    '%s: the exit completes; the sessions item is DONE and the surviving payslip grant keeps the sessions (FR-013)',
    async (_name, grants) => {
      const t = await tenant();
      const a = await school(t);
      const user = await person(t);
      for (const options of grants) await held(user, a, options);
      await db.prisma.user_sessions.create({
        data: {
          user_id: user,
          tenant_id: t,
          session_token: randomUUID(),
          expires_at: new Date(Date.now() + DAY),
        },
      });

      const result = await runExitFence(
        db.prisma,
        await dueFence(user, a),
        new Date(),
      );

      expect(result.items).toMatchObject({ GRANTS: 'DONE', SESSIONS: 'DONE' });
      expect(await unended(user)).toEqual([
        expect.objectContaining({
          operations: [PAYSLIP],
          effective_to: null,
        }),
      ]);
      expect((await unended(user))[0].effective_from.getTime()).toBeLessThan(
        Date.now(),
      );
      expect(
        await db.prisma.user_sessions.count({
          where: { user_id: user, is_active: true },
        }),
      ).toBe(1);
    },
  );

  it('never covers days that no preserved grant covered', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await held(user, a, { operations: [PAYSLIP, CAPABILITY], to: 1 });
    await held(user, a, { operations: [PAYSLIP, 'files.read'], from: 10 });

    const result = await runExitFence(
      db.prisma,
      await dueFence(user, a),
      new Date(),
    );

    expect(result.items.GRANTS).toBe('DONE');
    const left = await unended(user);
    expect(left.map((g) => g.operations)).toEqual([[PAYSLIP]]);
    expect(left[0].effective_to?.getTime()).toBeLessThan(Date.now() + 2 * DAY);
  });

  it('a deprovision ends two TENANT-scope grants that narrow to one set', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    const tenantScope = true;
    await held(user, a, { operations: [PAYSLIP, CAPABILITY], tenantScope });
    await held(user, a, { operations: [PAYSLIP, 'files.read'], tenantScope });

    await deprovisionProfile(
      db.prisma,
      supabase,
      t,
      user,
      await admin(t, null),
    );

    expect((await unended(user)).map((g) => g.operations)).toEqual([[PAYSLIP]]);
  });
});

/** A school-named approver nomination, written as the naming path writes it. */
async function nomination(principal: string, at: School): Promise<string> {
  const actor = await person(at.tenant);
  const effective_from = new Date(Date.now() - DAY);
  const intent_id = randomUUID();
  const request_digest = 'd'.repeat(64);
  return db.prisma.$transaction(async (tx) => {
    const row = await tx.access_grants.create({
      data: {
        tenant_id: at.tenant,
        scope_kind: 'SCHOOL',
        organization_id: at.id,
        principal_id: principal,
        role: null,
        operations: ['school.named_approver.fee_waiver'],
        delegable: false,
        granted_by: actor,
        effective_from,
        effective_to: new Date(Date.now() + 30 * DAY),
        status: 'ACTIVE',
        intent_id,
        request_digest,
        grant_key: randomUUID(),
      },
      select: { id: true },
    });
    await tx.access_grant_events.create({
      data: {
        tenant_id: at.tenant,
        organization_id: at.id,
        grant_id: row.id,
        kind: 'ISSUED',
        to_version: 1,
        effective_at: effective_from,
        actor_id: actor,
        intent_id,
        request_digest,
        reason: 'named',
      },
    });
    return row.id;
  });
}

describe('FR-019 a removal ends a nomination by a record', () => {
  it('deprovisions a named approver and appends the ending, leaving the row', async () => {
    const t = await tenant();
    const a = await school(t);
    const user = await person(t);
    await role(user, a);
    const named = await nomination(user, a);

    await deprovisionProfile(
      db.prisma,
      supabase,
      t,
      user,
      await admin(t, a.id),
    );

    expect(
      await db.prisma.access_grant_revocations.count({
        where: { grant_id: named },
      }),
    ).toBe(1);
    expect(
      await db.prisma.access_grants.findFirst({
        where: { id: named },
        select: { status: true, version: true },
      }),
    ).toEqual({ status: 'ACTIVE', version: 1 });
  });
});

describe('FR-019 the access exit fence keeps the administrator rules', () => {
  /** An administrator with one other grant and a session; a second admin or not. */
  async function fencedAdministrator(withSuccessor: boolean) {
    const x = await onlyAdministrator();
    const other = await grant(x.user, x.a, { role: 'teacher' });
    if (withSuccessor)
      await grant(await person(x.t), x.a, { role: 'school_administrator' });
    await db.prisma.user_sessions.create({
      data: {
        user_id: x.user,
        tenant_id: x.t,
        session_token: randomUUID(),
        expires_at: new Date(Date.now() + DAY),
      },
    });
    return { ...x, other, fence: await dueFence(x.user, x.a) };
  }

  it.each([
    ['is the last one', false],
    ['has a successor but the recorder may not revoke the role', true],
  ])(
    'holds only the administrator grant when the leaver %s, and asks for attention',
    async (_name, withSuccessor) => {
      const x = await fencedAdministrator(withSuccessor);

      const result = await runExitFence(db.prisma, x.fence, new Date());

      expect(result.items).toMatchObject({
        GRANTS: 'FAILED',
        SESSIONS: 'DONE',
      });
      expect(await openGrants(x.user, x.t, x.a.id)).toEqual([x.only]);
      expect(
        await db.prisma.user_sessions.count({
          where: { user_id: x.user, is_active: true },
        }),
      ).toBe(0);
      expect(
        await db.prisma.access_exit_fences.findFirst({
          where: { id: x.fence.id },
          select: { status: true },
        }),
      ).toEqual({ status: 'ATTENTION' });
    },
  );

  it('ends the administrator grant too when the recorder may', async () => {
    const x = await fencedAdministrator(true);
    const fence = { ...x.fence, created_by: await operatorPerson() };
    await db.prisma.access_exit_fences.update({
      where: { id: fence.id },
      data: { created_by: fence.created_by },
    });

    const result = await runExitFence(db.prisma, fence, new Date());

    expect(result.items.GRANTS).toBe('DONE');
    expect(await openGrants(x.user, x.t, x.a.id)).toEqual([]);
  });

  it('refuses to schedule a fence for the last administrator', async () => {
    const x = await onlyAdministrator();

    await expect(
      scheduleExitFence(
        { prisma: db.prisma, grants: {} as never, logger: new Logger() },
        { tenantId: x.t, principalId: await person(x.t) } as never,
        {
          principal_id: x.user,
          organization_id: x.a.id,
          effective_at: new Date(Date.now() + DAY).toISOString(),
          intent_id: randomUUID(),
        } as never,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.LAST_ADMINISTRATOR' });
    expect(
      await db.prisma.access_exit_fences.count({
        where: { principal_id: x.user },
      }),
    ).toBe(0);
  });

  it('refuses the direct staff exit before it is recorded', async () => {
    const x = await onlyAdministrator();
    const actor = await admin(x.t, null);
    const { staffId } = await dueExit(x.user, x.a, actor);
    const schedule = jest.fn();

    await expect(
      scheduleStaffExit(
        { prisma: db.prisma, supabase, exitService: { schedule } as never },
        {
          tenantId: x.t,
          actorUserId: actor,
          staffId,
          scope: { tenantWide: true, organizationIds: [] },
          request: {
            intentId: randomUUID(),
            effectiveAt: new Date(Date.now() + DAY).toISOString(),
            reason: 'Resigned',
          },
        },
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.LAST_ADMINISTRATOR' });
    expect(schedule).not.toHaveBeenCalled();
  });

  it('records a refused due staff exit for attention', async () => {
    const x = await onlyAdministrator();
    const { transitionId } = await dueExit(x.user, x.a, await admin(x.t, null));

    await processDueStaffExits(db.prisma, supabase, new Date(), 100);

    expect(
      await db.prisma.audit_logs.findFirst({
        where: { tenant_id: x.t, action: 'staff.exit.fence_refused' },
        select: { resource_id: true, status: true },
      }),
    ).toEqual({ resource_id: transitionId, status: 'failure' });
  });
});

describe('FR-019 the refusals of a removal', () => {
  it.each(['tenant-wide', 'school-scoped'])(
    'keeps the last administrator when the id is sent in capitals (%s actor)',
    async (kind) => {
      const x = await onlyAdministrator();
      const actor = await admin(x.t, kind === 'tenant-wide' ? null : x.a.id);

      await expect(
        deprovisionProfile(
          db.prisma,
          supabase,
          x.t,
          x.user.toUpperCase(),
          actor,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS.GRANT.LAST_ADMINISTRATOR' });
      expect(await untouched(x.only)).toBe(true);
    },
  );

  it.each(['tenant-wide', 'school-scoped'])(
    'ends no school_administrator grant for an actor who may not revoke one (%s)',
    async (kind) => {
      const x = await onlyAdministrator();
      const successor = await person(x.t);
      await grant(successor, x.a, { role: 'school_administrator' });
      // A legacy admin label only: no grantor of this role.
      const actor = await admin(x.t, kind === 'tenant-wide' ? null : x.a.id);

      await expect(
        deprovisionProfile(db.prisma, supabase, x.t, x.user, actor),
      ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
      expect(await untouched(x.only)).toBe(true);
    },
  );
});

describe('FR-019 a deprovision ends the grants at the schools left', () => {
  it('school-scoped: ends the grants of that school only, and the guard refuses', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, x.a.id);
    expect(await guardAdmits(x.user, x.a)).toBe(true);

    await deprovisionProfile(db.prisma, supabase, x.t1, x.user, actor);

    await expectOnlyPreservedAt(x.user, x.a);
    expect(await guardAdmits(x.user, x.a)).toBe(false);
    expect(await guardAdmits(x.user, x.b)).toBe(true);
    expect(await untouched(x.liveB)).toBe(true);
    expect(await untouched(x.liveOther)).toBe(true);
    expect(ban).not.toHaveBeenCalled();
  });

  it('school-scoped: a grant-store-only survivor at a sibling school keeps the tenant context and sessions', async () => {
    const t = await tenant();
    const a = await school(t);
    const b = await school(t);
    const user = await person(t);
    await role(user, a);
    await grant(user, a);
    const atB = await grant(user, b);
    await db.prisma.user_sessions.create({
      data: {
        user_id: user,
        tenant_id: t,
        session_token: randomUUID(),
        expires_at: new Date(Date.now() + DAY),
      },
    });

    await deprovisionProfile(
      db.prisma,
      supabase,
      t,
      user,
      await admin(t, a.id),
    );

    expect(await openGrants(user, t, a.id)).toEqual([]);
    expect(await untouched(atB)).toBe(true);
    expect(await profile(user)).toMatchObject({ tenant_id: t });
    expect((await profile(user))?.status).not.toBe('archived');
    expect(ban).not.toHaveBeenCalled();
    expect(
      await db.prisma.user_sessions.count({
        where: { user_id: user, tenant_id: t, is_active: true },
      }),
    ).toBe(1);
  });

  it('tenant-wide: ends every grant in the tenant and none outside it', async () => {
    const x = await leaver();
    const actor = await admin(x.t1, null);
    const tenantScoped = await grant(x.user, x.a, {
      role: null,
      operations: ['files.read'],
      tenantScope: true,
    });

    await deprovisionProfile(db.prisma, supabase, x.t1, x.user, actor);

    await expectOnlyPreservedAt(x.user, x.a);
    expect(await openGrants(x.user, x.t1, x.b.id)).toEqual([]);
    expect(await openGrants(x.user, x.t1, null)).not.toContain(tenantScoped);
    expect(await untouched(x.liveOther)).toBe(true);
    expect(await guardAdmits(x.user, x.a)).toBe(false);
    expect(await guardAdmits(x.user, x.b)).toBe(false);
  });
});
