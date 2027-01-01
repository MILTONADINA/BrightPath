/**
 * Feature 55 FR-004 / FR-005, gate [73] part 5: the guarded receipt transitions
 * reconciliation performs, on the in-process database carrying the whole
 * migration chain. The production service runs through a real PrismaService.
 * The PostgreSQL spec beside this file stays the gate's database proof.
 */
import { createHash, randomUUID } from 'node:crypto';
import { ensurePlatformPrincipalMirror } from '../auth/role-grants/platform-principal-mirror.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  providerSubject,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';

jest.setTimeout(300_000);

let db: ReleaseAuthorityDb;
let service: ProviderCallbackReconciliationService;
const tenantId = randomUUID();
const school = randomUUID();
const receipt = randomUUID();
const scope = { tenantWide: false, organizationIds: [school] };
let actor = '';

beforeAll(async () => {
  db = await startWholeChain();
  const { prisma } = db;
  service = new ProviderCallbackReconciliationService(prisma);
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: 'Fixture',
      slug: `t-${tenantId}`,
      type: 'school',
      country_code: 'KE',
    },
  });
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: {
        id: school,
        tenant_id: tenantId,
        name: 'Fixture School',
        type: 'school',
      },
    });
    await tx.schools.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        name: 'Fixture School',
      },
    });
  });
  actor = (await providerSubject(prisma)).id;
  const granter = (await providerSubject(prisma)).id;
  await prisma.profiles.create({
    data: {
      id: actor,
      tenant_id: tenantId,
      email: `staff-${actor}@fixture.example`,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
  await prisma.$transaction((tx) => ensurePlatformPrincipalMirror(tx, actor));
  await prisma.public_users.upsert({
    where: { id: actor },
    update: {},
    create: {
      id: actor,
      email: `staff-${actor}@fixture.example`,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  // A named grant counts only for a staff member: the role grant, then the name.
  const grant = (over: { role?: string; operations: string[] }) =>
    prisma.access_grants.create({
      data: {
        tenant_id: tenantId,
        scope_kind: 'SCHOOL',
        organization_id: school,
        principal_id: actor,
        ...over,
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 60_000),
        granted_by: granter,
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: createHash('sha256')
          .update(`${actor}:${over.operations.join()}`)
          .digest('hex'),
      },
    });
  await grant({
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  await grant({ operations: ['provider.callback.reconcile'] });
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_operation_contracts
       (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
     VALUES ('fixture.collection', 1, 'payment', 'hmac-sha256', 300, 4096)`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_receipts
       (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
        environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
        received_at, verified_at, state, retained_result, version)
     VALUES ('${receipt}', '${tenantId}', '${school}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', 'event-1', '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'CONFLICT', '{}', 1)`,
  );
});

afterAll(async () => {
  await db?.stop();
});

const command = {
  intent_id: randomUUID(),
  outcome: 'RECONCILED' as const,
  reason: 'checked against the provider statement',
  base_version: 1,
};

it('records one outcome under the lock, answers the same intent once and refuses other content', async () => {
  const act = (over: Partial<typeof command> = {}) =>
    service.reconcile(tenantId, actor, receipt, { ...command, ...over }, scope);
  await expect(act()).resolves.toMatchObject({
    state: 'RECONCILED',
    version: 2,
  });
  await expect(act()).resolves.toMatchObject({
    state: 'RECONCILED',
    version: 2,
  });
  await expect(act({ reason: 'another reason' })).rejects.toMatchObject({
    provenNoEffect: true,
    status: 409,
  });
  expect(
    await db.prisma.provider_callback_reconciliations.count({
      where: { tenant_id: tenantId, receipt_id: receipt },
    }),
  ).toBe(1);
});

it('the database refuses to rewrite what a receipt recorded', async () => {
  await expect(
    db.prisma.provider_callback_receipts.updateMany({
      where: { id: receipt, tenant_id: tenantId },
      data: { raw_body_sha256: 'b'.repeat(64) },
    }),
  ).rejects.toThrow();
});
