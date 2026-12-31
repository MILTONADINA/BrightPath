/**
 * Feature 30 FR-074 / FR-075 (AS-R7-AC1, AC2, AC5): who writes the tenant owner
 * record, against a real PostgreSQL (PGlite) that replays the whole migration
 * chain. Sign-up, provisioning helpers, the platform invitation route and the
 * acceptance are the product's own; only invitation delivery is a sandbox.
 */
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { recordBootstrapOwner } from '../../identity/identity-invitation-owner-record.helper';
import { digestInvitationContact } from '../../identity/identity-invitation-token.helper';
import { deliverOwnerInvitation } from '../../domain-persistence/tenant-provisioning-owner-invitation.helper';
import { SetupType } from '../../organization/dto/initialize-org.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../../release-authority/testing/release-authority-pglite.fixtures';
import {
  ownerRows,
  signUp,
  startWholeChain,
} from './testing/tenant-owner.spec-helper';

import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
  sandboxPorts,
  type ProvisioningWorld,
} from './testing/provisioned-owner.spec-helper';

jest.setTimeout(180_000);

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let operator: string;
let provisioning: ProvisioningWorld;

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, {
    // Room for the refused sign-up's own connection beside the suite's.
    RELEASE_AUTHORITY_PGLITE_MAX_CONNECTIONS: '2',
  });
  db = await startWholeChain();
  prisma = db.prisma;
  provisioning = await provisioningWorld(prisma);
  operator = provisioning.operator;
});
afterAll(async () => {
  await db.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

const ownerEmail = () => `owner-${randomUUID()}@fixture.example`;

const SIGN_UPS: [string, Parameters<typeof signUp>[1]][] = [
  ['a school without an institution level', {}],
  ['a school with an institution level', { institutionLevel: 'secondary' }],
  ['a group', { setupType: SetupType.GROUP }],
];

describe('FR-075 AS-R7-AC1sign-up records the founder', () => {
  it.each(SIGN_UPS)(
    '%s: one live record, in the tenant transaction',
    async (_n, options) => {
      const made = await signUp(prisma, options);
      await expect(ownerRows(prisma, made.tenantId)).resolves.toEqual([
        {
          owner_person_id: made.founder,
          source: 'SELF_SIGNUP',
          ended_at: null,
          with_tenant: true,
        },
      ]);
      // The actor row that audit_logs.user_id references.
      await expect(
        prisma.public_users.count({
          where: { id: made.founder, tenant_id: made.tenantId },
        }),
      ).resolves.toBe(1);
    },
  );

  it('writes no tenant when the record cannot be written', async () => {
    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION public.fixture_refuse_owner() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'owner refused'; END $$`);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER fixture_refuse_owner
      BEFORE INSERT ON public.tenant_owner_records
      FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse_owner()`);
    try {
      const before = await prisma.tenants.count();
      // After a server-side error the test server can leave one reply too many
      // on the connection that provoked it, so the next query there may read
      // another query's answer. The refused sign-up gets its own connection,
      // closed afterwards; the count is read on one that never saw the error.
      const refused = new PrismaService();
      try {
        await expect(signUp(refused)).rejects.toBeDefined();
      } finally {
        await refused.$disconnect();
      }
      await expect(prisma.tenants.count()).resolves.toBe(before);
    } finally {
      await prisma.$executeRawUnsafe(
        'DROP TRIGGER fixture_refuse_owner ON public.tenant_owner_records',
      );
      await prisma.$executeRawUnsafe(
        'DROP FUNCTION public.fixture_refuse_owner()',
      );
    }
  });
});

describe('FR-075 AS-R7-AC2the bootstrap invitation records the owner', () => {
  it('accepting the bootstrap-owner invitation writes it', async () => {
    const email = ownerEmail();
    const tenant = await provision(provisioning, email);
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toEqual([]);
    const invitee = await accept(provisioning, tenant.invitation.token, email);
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toMatchObject([
      {
        owner_person_id: invitee,
        source: 'PROVISIONING_INVITATION',
        ended_at: null,
      },
    ]);
  });

  it('writes it for the invitation reissued to the same contact', async () => {
    const email = ownerEmail();
    const tenant = await provision(provisioning, email);
    // In-app delivery performs no effect, so the bootstrap row is withdrawn.
    await deliverOwnerInvitation(
      prisma,
      sandboxPorts(prisma, true),
      {
        tenantId: tenant.tenantId,
        organizationId: tenant.organizationId,
        operatorId: operator,
        contactEmail: email,
      },
      tenant.invitation,
    );
    await expect(
      accept(provisioning, tenant.invitation.token, email),
    ).rejects.toBeDefined();
    const token = await platformInvite(
      provisioning,
      tenant,
      email.toUpperCase(),
    );
    const invitee = await accept(provisioning, token, email);
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toMatchObject([
      { owner_person_id: invitee },
    ]);
  });

  it('writes none for an administrator invitation to another contact', async () => {
    const tenant = await provision(provisioning, ownerEmail());
    const other = ownerEmail();
    await accept(
      provisioning,
      await platformInvite(provisioning, tenant, other),
      other,
    );
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toEqual([]);
  });

  it('leaves a tenant that already has a record as it is', async () => {
    const email = ownerEmail();
    const tenant = await provision(provisioning, email);
    const former = randomUUID();
    // No product writer ends a record yet: the ended state is set here.
    await prisma.$executeRaw`
      INSERT INTO public.tenant_owner_records
        (tenant_id, owner_person_id, source, ended_at)
      VALUES (${tenant.tenantId}::uuid, ${former}::uuid, 'SELF_SIGNUP', now())`;
    await accept(provisioning, tenant.invitation.token, email);
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toMatchObject([
      { owner_person_id: former },
    ]);
  });

  it('writes none for a ceiling that is not the school administrator', async () => {
    const email = ownerEmail();
    const tenant = await provision(provisioning, email);
    await prisma.$transaction((tx) =>
      recordBootstrapOwner(tx, {
        tenantId: tenant.tenantId,
        capabilityCeilingRef: 'ceiling:teacher',
        contactDigest: digestInvitationContact(email),
        ownerPersonId: randomUUID(),
        now: new Date(),
      }),
    );
    await expect(ownerRows(prisma, tenant.tenantId)).resolves.toEqual([]);
  });
});

describe('FR-074 AS-R7-AC5what the table refuses', () => {
  const holds = async (role: string, right: string) => {
    const [row] = await prisma.$queryRawUnsafe<{ held: boolean }[]>(
      `SELECT has_table_privilege('${role}', 'public.tenant_owner_records', '${right}') AS held`,
    );
    return row.held;
  };

  it('a second live record of one tenant', async () => {
    const made = await signUp(prisma);
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO public.tenant_owner_records (tenant_id, owner_person_id, source)
         VALUES ('${made.tenantId}', '${randomUUID()}', 'SELF_SIGNUP')`,
      ),
    ).rejects.toThrow(/tenant_owner_records_one_live/);
    await prisma.$queryRaw`SELECT 1`.catch(() => undefined);
  });

  it.each([
    ['SELECT', true],
    ['INSERT', true],
    ['UPDATE', false],
    ['DELETE', false],
    ['TRUNCATE', false],
  ])('the backend role: %s is %s', async (right, held) => {
    await expect(holds('service_role', right)).resolves.toBe(held);
  });

  it.each(['anon', 'authenticated'])('any right for %s', async (role) => {
    for (const right of ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
      await expect(holds(role, right)).resolves.toBe(false);
    }
  });

  it('has row security on', async () => {
    await expect(
      prisma.$queryRawUnsafe(
        `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.tenant_owner_records'::regclass`,
      ),
    ).resolves.toEqual([{ relrowsecurity: true }]);
  });
});
