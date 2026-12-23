import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import { provisionImportedStaffProfile } from './misc-staff-profile-provisioning.helper';
import { acceptIdentityInvitation } from '../identity/identity-invitation-accept.helper';
import { writeAcceptedProfile } from '../onboarding/onboarding-invitation-profile.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from '../identity/identity-invitation-token.helper';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';

const url = process.env.BP_R10_POSTGRES_URL;
function ownedDatabaseUrl(): string {
  if (!url || new URL(url).hostname !== '127.0.0.1') {
    throw new Error(
      'BP_R10_POSTGRES_URL must name the owned loopback database',
    );
  }
  return url;
}
// INV-VERIFY-014: behavioural cases register only against the runner-owned
// database. scripts/run-w2-01a-r10-postgres.mjs floors their count and
// refuses pending cases, so an absent database can never read as a pass. A
// supplied URL that is not the owned loopback database still refuses at load.
if (url) ownedDatabaseUrl();
else {
  describe('R10 PostgreSQL harness admission', () => {
    it('requires the runner-owned loopback database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'BP_R10_POSTGRES_URL must name the owned loopback database',
      );
    });
  });
}
const describePg = url
  ? describe
  : (_name: string, _suite: () => void): void => undefined;
const pool = new Pool({ connectionString: url, max: 3 });
const prisma = new PrismaClient({
  adapter: new PrismaPg(pool, { schema: 'public' }),
});
const db = prisma as PrismaService;
const a = randomUUID();
const b = randomUUID();
const org = randomUUID();
const actor = randomUUID();
const email = () => `${randomUUID()}@example.test`;

async function profile(tenant: string | null) {
  const id = randomUUID();
  await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
  await pool.query(
    'INSERT INTO public.profiles(id,tenant_id,full_name,email) VALUES ($1,$2,$3,$4)',
    [id, tenant, 'Held Identity', email()],
  );
  return id;
}
async function attempt(id: string) {
  const rows = await pool.query(
    "SELECT resolved, metadata FROM public.security_audit_events WHERE metadata->>'auth_user_id' = $1 ORDER BY created_at DESC",
    [id],
  );
  return rows.rows[0];
}
async function importStaff(id: string, address: string) {
  const deleteUser = jest.fn(async () => ({ error: null }));
  const client = {
    auth: {
      admin: {
        inviteUserByEmail: jest.fn(async () => ({
          data: { user: { id, email: address } },
          error: null,
        })),
        // The provider create call echoes this attempt's own email and marker.
        createUser: jest.fn(
          async (args: {
            email: string;
            user_metadata: Record<string, unknown>;
          }) => ({
            data: {
              user: {
                id,
                email: args.email,
                created_at: new Date(Date.now() + 1000).toISOString(),
                user_metadata: args.user_metadata,
              },
            },
            error: null,
          }),
        ),
        deleteUser,
      },
    },
  } as SupabaseClient;
  return {
    deleteUser,
    run: () =>
      provisionImportedStaffProfile(db, client, actor, {
        email: address,
        full_name: 'Imported Name',
      }),
  };
}

describePg('INV-TENANCY-027 R10 profile tenant boundary on PostgreSQL', () => {
  beforeAll(async () => {
    process.env.ENCRYPTION_KEY = 'r10-offline-proof-key';
    process.env.FRONTEND_URL = 'https://portal.example.test';
    await pool.query(
      "INSERT INTO public.tenants(id,name,type,slug,country_code,currency,timezone) VALUES ($1::uuid,'A','school',$1::text,'KE','KES','Africa/Nairobi'),($2::uuid,'B','school',$2::text,'KE','KES','Africa/Nairobi')",
      [a, b],
    );
    await pool.query(
      "WITH org AS (INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School','school') RETURNING id) INSERT INTO public.schools(tenant_id,organization_id,name) SELECT $2,id,'School' FROM org",
      [org, a],
    );
    await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [actor]);
    await pool.query(
      "INSERT INTO public.profiles(id,tenant_id,school_id,organization_id,full_name,email) VALUES ($1,$2,$3,$3,'Actor',$4)",
      [actor, a, org, email()],
    );
    await pool.query(
      "INSERT INTO public.user_roles(user_id,tenant_id,role) VALUES ($1,$2,'admin')",
      [actor, a],
    );
    await pool.query(
      "INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,'Actor','Admin')",
      [actor, a, email()],
    );
    const founder = await profile(a);
    await prisma.access_grants.create({
      data: {
        tenant_id: a,
        organization_id: org,
        scope_kind: 'SCHOOL',
        principal_id: actor,
        role: 'school_administrator',
        operations: [...ROLE_CAPABILITIES.school_administrator],
        granted_by: founder,
        effective_from: new Date(Date.now() - 60000),
        status: 'ACTIVE',
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: 'b'.repeat(64),
      },
    });
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  it('preserves the legacy privileged signup helper first binding without widening its ACL', async () => {
    const id = await profile(null);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // Provider-owned auth.uid fixture only; transaction rollback restores it.
      await c.query(
        `CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT '${id}'::uuid$$`,
      );
      await c.query(
        "SELECT public.create_profile_for_signup($1,$2,'Founder',$3)",
        [id, a, email()],
      );
      expect(
        (
          await c.query('SELECT tenant_id FROM public.profiles WHERE id=$1', [
            id,
          ])
        ).rows[0].tenant_id,
      ).toBe(a);
      for (const role of ['anon', 'authenticated']) {
        expect(
          (
            await c.query(
              "SELECT has_function_privilege($1,'public.create_profile_for_signup(uuid,uuid,text,text)','EXECUTE') AS allowed",
              [role],
            )
          ).rows[0].allowed,
        ).toBe(false);
      }
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
  it('R8 original scope-changing upsert is rejected by the database independently of the importer fix', async () => {
    const id = await profile(b);
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.tenant_bind_reason', 'provisioning_create', true)`;
        return tx.profiles.upsert({
          where: { id },
          create: { id, tenant_id: a },
          update: { tenant_id: a },
        });
      }),
    ).rejects.toThrow('Profile tenant is immutable');
    expect(
      (
        await pool.query('SELECT tenant_id FROM public.profiles WHERE id=$1', [
          id,
        ])
      ).rows[0].tenant_id,
    ).toBe(b);
  });
  it.each(['standalone', 'group'])(
    'preserves %s founder first binding in its signup SQL function',
    async (kind) => {
      const id = await profile(null);
      const result =
        kind === 'group'
          ? await pool.query(
              "SELECT * FROM public.initialize_tenant_for_group_signup($1,'Founder group','KE','KES','Founder',$2)",
              [id, email()],
            )
          : await pool.query(
              "SELECT * FROM public.initialize_tenant_for_signup($1,'Founder school','KE','KES','secondary','Founder',$2,'secondary')",
              [id, email()],
            );
      expect(result.rows[0].message).toBe('Success');
      expect(
        (
          await pool.query(
            'SELECT tenant_id FROM public.profiles WHERE id=$1',
            [id],
          )
        ).rows[0].tenant_id,
      ).toBe(result.rows[0].tenant_id);
      await expect(
        pool.query('UPDATE public.profiles SET tenant_id=$1 WHERE id=$2', [
          a,
          id,
        ]),
      ).rejects.toMatchObject({ code: '23514' });
    },
  );
  it.each([b, null])(
    'rejects an established tenant change to %s even for service_role and every declared reason',
    async (target) => {
      const id = await profile(a);
      for (const reason of [
        '',
        'invitation_accept',
        'provisioning_create',
        'tenant_onboarding',
      ]) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          await c.query('SET LOCAL ROLE service_role');
          await c.query("SELECT set_config('app.tenant_bind_reason',$1,true)", [
            reason,
          ]);
          await expect(
            c.query('UPDATE public.profiles SET tenant_id=$1 WHERE id=$2', [
              target,
              id,
            ]),
          ).rejects.toMatchObject({ code: '23514' });
        } finally {
          await c.query('ROLLBACK');
          c.release();
        }
        expect(
          (
            await pool.query(
              'SELECT tenant_id FROM public.profiles WHERE id=$1',
              [id],
            )
          ).rows[0].tenant_id,
        ).toBe(a);
      }
    },
  );
  it.each(['', 'unknown'])(
    'rejects NULL binding with missing/unknown reason %s',
    async (reason) => {
      const id = await profile(null);
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.tenant_bind_reason', ${reason}, true)`;
          return tx.profiles.updateMany({
            where: { id },
            data: { tenant_id: a },
          });
        }),
      ).rejects.toThrow('Profile tenant binding reason is required');
      expect(
        (
          await pool.query(
            'SELECT tenant_id FROM public.profiles WHERE id=$1',
            [id],
          )
        ).rows[0].tenant_id,
      ).toBeNull();
    },
  );
  it.each(['invitation_accept', 'provisioning_create', 'tenant_onboarding'])(
    'accepts declared first binding %s and does not leak it to the next transaction',
    async (reason) => {
      const id = await profile(null);
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.tenant_bind_reason', ${reason}, true)`;
        await tx.profiles.updateMany({ where: { id }, data: { tenant_id: a } });
      });
      expect(
        (
          await pool.query(
            'SELECT tenant_id FROM public.profiles WHERE id=$1',
            [id],
          )
        ).rows[0].tenant_id,
      ).toBe(a);
      const next = await profile(null);
      await expect(
        prisma.profiles.updateMany({
          where: { id: next },
          data: { tenant_id: a },
        }),
      ).rejects.toThrow('Profile tenant binding reason is required');
    },
  );
  it('preserves NULL-to-NULL and same-tenant updates without a reason', async () => {
    for (const tenant of [null, a]) {
      const id = await profile(tenant);
      await expect(
        prisma.profiles.updateMany({
          where: { id },
          data: { tenant_id: tenant, full_name: 'Updated' },
        }),
      ).resolves.toEqual({ count: 1 });
    }
  });
  it('FR-009/FR-019 acceptance consumes and binds the authenticated subject in one real transaction', async () => {
    const id = await profile(null);
    const token = 'a'.repeat(64);
    const contact = email();
    const invitationId = randomUUID();
    // AUTH-004: acceptance reads the provider-confirmed address. The hermetic
    // bootstrap's auth.users has only id, so give it the provider columns read.
    await pool.query(
      `ALTER TABLE auth.users
         ADD COLUMN IF NOT EXISTS email text,
         ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz,
         ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
         ADD COLUMN IF NOT EXISTS banned_until timestamptz`,
    );
    await pool.query(
      'UPDATE auth.users SET email = $2, email_confirmed_at = now() WHERE id = $1',
      [id, contact],
    );
    await prisma.identity_invitations.create({
      data: {
        id: invitationId,
        tenant_id: a,
        organization_id: org,
        issued_by: actor,
        issue_intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        purpose: 'staff',
        state: 'pending',
        intended_contact_digest: digestInvitationContact(contact),
        token_hash: hashInvitationToken(token),
        capability_ceiling_ref: 'ceiling:teacher',
        expires_at: new Date(Date.now() + 60000),
      },
    });
    const ports = roleGrantInvitationPorts(prisma);
    const grant = jest.spyOn(ports, 'grantOnAcceptance');
    await expect(
      acceptIdentityInvitation(
        { prisma: db, refusalFloorMs: 0, ports },
        {
          subjectId: id,
          tenantId: null,
          verifiedEmail: contact,
          now: new Date(),
        },
        { token, intent_id: randomUUID() },
      ),
    ).resolves.toMatchObject({ invitation_id: invitationId });
    expect(grant).toHaveBeenCalledTimes(1);
    expect(
      await prisma.access_grants.count({
        where: {
          principal_id: id,
          tenant_id: a,
          organization_id: org,
          role: 'teacher',
        },
      }),
    ).toBe(1);
    expect(
      await prisma.audit_logs.count({
        where: {
          tenant_id: a,
          action: 'identity.invitation.accepted',
          resource_id: invitationId,
        },
      }),
    ).toBe(1);
    expect(
      (
        await prisma.identity_invitations.findUnique({
          where: { id: invitationId },
        })
      )?.state,
    ).toBe('consumed');
    expect(
      (
        await pool.query('SELECT tenant_id FROM public.profiles WHERE id=$1', [
          id,
        ])
      ).rows[0].tenant_id,
    ).toBe(a);
  });
  it('preserves legacy acceptance first binding', async () => {
    const id = await profile(null);
    await prisma.$transaction((tx) =>
      writeAcceptedProfile(
        tx,
        id,
        { tenant_id: a, display_name: 'Invitee', email: email() },
        org,
        {
          tenant_id: null,
          organization_id: null,
          full_name: 'Held Identity',
          email: null,
        },
      ),
    );
    expect(
      (
        await pool.query('SELECT tenant_id FROM public.profiles WHERE id=$1', [
          id,
        ])
      ).rows[0].tenant_id,
    ).toBe(a);
  });
  it('provisions a new identity with unique profile/mirror inserts and completes the receipt', async () => {
    const id = randomUUID();
    await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
    const f = await importStaff(id, email());
    await expect(f.run()).resolves.toMatchObject({
      id,
      tenant_id: a,
      access_granted: false,
    });
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(await attempt(id)).toMatchObject({
      resolved: true,
      metadata: { stage: 'completed' },
    });
    expect(await prisma.staff.count({ where: { user_id: id } })).toBe(1);
    expect(await prisma.user_roles.count({ where: { user_id: id } })).toBe(0);
  });
  it.each([a, b, null])(
    'R8 late profile collision (%s) cannot rename, reparent, employ or delete the identity; operator quarantine remains',
    async (tenant) => {
      const id = randomUUID();
      const address = email();
      await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      const f = await importStaff(id, address);
      const original = prisma.tenants.findUnique.bind(prisma.tenants);
      jest
        .spyOn(prisma.tenants, 'findUnique')
        .mockImplementationOnce(async (args) => {
          await pool.query(
            "INSERT INTO public.profiles(id,tenant_id,full_name,email) VALUES ($1,$2,'Held Identity',$3)",
            [id, tenant, address],
          );
          return original(args);
        });
      await expect(f.run()).rejects.toThrow();
      expect(
        (
          await pool.query(
            'SELECT tenant_id,full_name,email FROM public.profiles WHERE id=$1',
            [id],
          )
        ).rows[0],
      ).toEqual({
        tenant_id: tenant,
        full_name: 'Held Identity',
        email: address,
      });
      expect(await prisma.staff.count({ where: { user_id: id } })).toBe(0);
      expect(await prisma.public_users.count({ where: { id } })).toBe(0);
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(await attempt(id)).toMatchObject({
        resolved: false,
        metadata: { identity_custody: 'conflict' },
      });
    },
  );
  it.each([b, null])(
    'late mirror collision (%s) rolls back the new profile without mutating the held mirror',
    async (tenant) => {
      const id = randomUUID();
      const address = email();
      await pool.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      const f = await importStaff(id, address);
      const original = prisma.tenants.findUnique.bind(prisma.tenants);
      jest
        .spyOn(prisma.tenants, 'findUnique')
        .mockImplementationOnce(async (args) => {
          await pool.query(
            "INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,'Held','Mirror')",
            [id, tenant, address],
          );
          return original(args);
        });
      await expect(f.run()).rejects.toThrow();
      expect(
        (
          await pool.query(
            'SELECT tenant_id,first_name FROM public.users WHERE id=$1',
            [id],
          )
        ).rows[0],
      ).toEqual({ tenant_id: tenant, first_name: 'Held' });
      expect(await prisma.profiles.count({ where: { id } })).toBe(0);
      expect(await prisma.staff.count({ where: { user_id: id } })).toBe(0);
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(await attempt(id)).toMatchObject({
        resolved: false,
        metadata: { identity_custody: 'conflict' },
      });
    },
  );
  it.each([b, null])(
    'pre-existing profile (%s) is quarantined, not adopted by import',
    async (tenant) => {
      const id = await profile(tenant);
      const f = await importStaff(id, email());
      await expect(f.run()).rejects.toThrow();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(await attempt(id)).toMatchObject({
        resolved: false,
        metadata: { identity_custody: 'conflict' },
      });
      expect(await prisma.staff.count({ where: { user_id: id } })).toBe(0);
    },
  );
  it('lost quarantine persistence leaves the durable indeterminate attempt and never compensates the held identity', async () => {
    const id = await profile(null);
    const address = email();
    const f = await importStaff(id, address);
    const original = prisma.security_audit_events.updateMany.bind(
      prisma.security_audit_events,
    );
    jest
      .spyOn(prisma.security_audit_events, 'updateMany')
      .mockImplementation(async (args) => {
        if ((JSON.stringify(args.data.metadata) ?? '').includes('conflict'))
          throw new Error('quarantine persistence unavailable');
        return original(args);
      });
    await expect(f.run()).rejects.toThrow(BackendProvisioningPending);
    expect(f.deleteUser).not.toHaveBeenCalled();
    const rows = await pool.query(
      "SELECT resolved,metadata FROM public.security_audit_events WHERE metadata->>'normalized_email'=$1",
      [address],
    );
    expect(rows.rows).toEqual([
      expect.objectContaining({
        resolved: false,
        metadata: expect.objectContaining({
          stage: 'auth_dispatching',
          identity_custody: 'unknown',
        }),
      }),
    ]);
    expect(await prisma.staff.count({ where: { user_id: id } })).toBe(0);
  });
});
