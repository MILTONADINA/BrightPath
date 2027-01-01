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
import { PROVIDER_CALLBACK_CATALOGUE } from './provider-callback-contract.helper';
import { persistVerifiedCallback } from './provider-callback-receipt-store.helper';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';

jest.setTimeout(300_000);

let db: ReleaseAuthorityDb;
let service: ProviderCallbackReconciliationService;
const tenantId = randomUUID();
const school = randomUUID();
const receipt = randomUUID();
const scope = { tenantWide: false, organizationIds: [school] };
let actor = '';
/** Holds the reconcile grant only under a second-factor condition. */
let conditional = '';
const sealedReceipt = randomUUID();
const sealedRow = randomUUID();
const provenReceipt = randomUUID();
const endedReceipt = randomUUID();
const CONTRACT = PROVIDER_CALLBACK_CATALOGUE[0];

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
  const granter = (await providerSubject(prisma)).id;
  const staff = async (mfaCondition: 'NONE' | 'REQUIRED') => {
    const person = (await providerSubject(prisma)).id;
    await prisma.profiles.create({
      data: {
        id: person,
        tenant_id: tenantId,
        email: `staff-${person}@fixture.example`,
        full_name: 'Fixture Person',
        status: 'active',
      },
    });
    await prisma.$transaction((tx) =>
      ensurePlatformPrincipalMirror(tx, person),
    );
    await prisma.public_users.upsert({
      where: { id: person },
      update: {},
      create: {
        id: person,
        email: `staff-${person}@fixture.example`,
        first_name: 'Fixture',
        last_name: 'Person',
      },
    });
    // A named grant counts only for a staff member: the role grant first.
    const grants = [
      { role: 'teacher', operations: [...ROLE_CAPABILITIES.teacher] },
      {
        operations: ['provider.callback.reconcile'],
        mfa_condition: mfaCondition,
      },
    ];
    for (const over of grants) {
      await prisma.access_grants.create({
        data: {
          tenant_id: tenantId,
          scope_kind: 'SCHOOL',
          organization_id: school,
          principal_id: person,
          ...over,
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 60_000),
          granted_by: granter,
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
          grant_key: createHash('sha256')
            .update(`${person}:${over.operations.join()}`)
            .digest('hex'),
        },
      });
    }
    return person;
  };
  actor = await staff('NONE');
  conditional = await staff('REQUIRED');
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_operation_contracts
       (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
     VALUES ('fixture.collection', 1, 'payment', 'hmac-sha256', 300, 4096),
       ('${CONTRACT.providerOperation}', ${CONTRACT.contractVersion}, '${CONTRACT.callbackClass}',
        '${CONTRACT.algorithm}', ${CONTRACT.replayWindowSeconds}, ${CONTRACT.payloadMaxBytes})
     ON CONFLICT DO NOTHING`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_receipts
       (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
        environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
        received_at, verified_at, state, retained_result, version)
     VALUES ('${receipt}', '${tenantId}', '${school}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', 'event-1', '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'CONFLICT', '{}', 1),
       ('${sealedReceipt}', '${tenantId}', '${school}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', 'event-2', '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'RECEIVED', '{}', 1)`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_receipts
       (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
        environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
        received_at, verified_at, state, retained_result, version)
     SELECT added.id::uuid, '${tenantId}', '${school}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', added.event, '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'RECEIVED', '{}', 1
       FROM (VALUES ('${provenReceipt}', 'event-3'), ('${endedReceipt}', 'event-4')) AS added(id, event)`,
  );
  // Another person is already recorded on the open reconciliation: sealed.
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_reconciliations
       (id, tenant_id, organization_id, receipt_id, kind, raw_body_sha256, actor_id)
     VALUES ('${sealedRow}', '${tenantId}', '${school}', '${sealedReceipt}', 'CONFLICT',
       '${'b'.repeat(64)}', '${conditional}')`,
  );
});

afterAll(async () => {
  await db?.stop();
});

/** The in-process database drops one query after it has raised an error. */
const settle = () => db.prisma.tenants.count().catch(() => 0);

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
  ).rejects.toThrow(/provider_callback_receipts\.history_guard/);
  await settle();
});

it('a second factor the grant asks for is read in the writing transaction', async () => {
  await expect(
    service.reconcile(
      tenantId,
      conditional,
      sealedReceipt,
      { ...command, intent_id: randomUUID() },
      scope,
      'a-session-with-no-elevation',
    ),
  ).rejects.toMatchObject({
    code: 'SECURITY.STEP_UP.REQUIRED',
    provenNoEffect: true,
  });
});

it('a live second factor of this session admits; one that has ended refuses, writing nothing', async () => {
  await db.prisma.$executeRawUnsafe(
    `INSERT INTO public.bff_session_principals (user_id, epoch)
     VALUES ('${conditional}', 0) ON CONFLICT DO NOTHING`,
  );
  await db.prisma.$executeRawUnsafe(
    `INSERT INTO public.auth_mfa_elevations
       (subject_user_id, provider_session_id, factor_id, principal_epoch)
     VALUES ('${conditional}', 'stepped-up', 'factor-1', 0)`,
  );
  const act = (receiptId: string) =>
    service.reconcile(
      tenantId,
      conditional,
      receiptId,
      { ...command, intent_id: randomUUID() },
      scope,
      'stepped-up',
    );
  await expect(act(provenReceipt)).resolves.toMatchObject({
    state: 'RECONCILED',
  });
  await db.prisma.$executeRawUnsafe(
    `UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
      WHERE subject_user_id = '${conditional}'`,
  );
  await expect(act(endedReceipt)).rejects.toMatchObject({
    code: 'SECURITY.STEP_UP.REQUIRED',
    provenNoEffect: true,
  });
  await settle();
  expect(
    await db.prisma.provider_callback_reconciliations.count({
      where: { tenant_id: tenantId, receipt_id: endedReceipt },
    }),
  ).toBe(0);
});

it('a sealed reconciliation actor is refused by the database as a stale receipt, changing nothing', async () => {
  await expect(
    service.reconcile(
      tenantId,
      actor,
      sealedReceipt,
      { ...command, intent_id: randomUUID() },
      scope,
    ),
  ).rejects.toMatchObject({
    code: 'PROVIDER.CALLBACK.RECEIPT_STALE',
    status: 409,
  });
  await settle();
  expect(
    await db.prisma.provider_callback_receipts.findFirstOrThrow({
      where: { id: sealedReceipt, tenant_id: tenantId },
      select: { state: true, version: true },
    }),
  ).toEqual({ state: 'RECEIVED', version: 1 });
});

it('an intent already used at another school of the tenant is refused as reuse', async () => {
  const other = randomUUID();
  const theirs = randomUUID();
  const intent = randomUUID();
  await db.prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id: other, tenant_id: tenantId, name: 'Other', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenantId, organization_id: other, name: 'Other' },
    });
  });
  await db.prisma.$executeRawUnsafe(
    `INSERT INTO public.provider_callback_receipts
       (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
        environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
        received_at, verified_at, state, retained_result, version)
     VALUES ('${theirs}', '${tenantId}', '${other}', 'fixture.collection', 1, 'account-ref-1',
       'sandbox', 'event-5', '${'a'.repeat(64)}', 'key-1', '{}', 0, now(), now(), 'RECEIVED', '{}', 1)`,
  );
  await db.prisma.provider_callback_reconciliations.create({
    data: {
      tenant_id: tenantId,
      organization_id: other,
      receipt_id: theirs,
      kind: 'OPERATOR',
      outcome: 'RECONCILED',
      reason: 'recorded at the other school',
      actor_id: actor,
      intent_id: intent,
    },
  });
  await expect(
    service.reconcile(
      tenantId,
      actor,
      sealedReceipt,
      { ...command, intent_id: intent },
      scope,
    ),
  ).rejects.toMatchObject({ status: 409, provenNoEffect: true });
});

it('a verified delivery is recorded once, then counted as duplicate or conflict', async () => {
  const deliver = (body: string, nonce: string) =>
    db.prisma.$transaction((tx) =>
      persistVerifiedCallback(
        tx,
        CONTRACT,
        {
          ok: true,
          providerEventId: 'delivery-1',
          signedAtSeconds: 1_800_000_000,
          keyId: 'key-1',
          rawBodySha256: body.repeat(64),
          deliveryNonceSha256: nonce.repeat(64),
          route: {
            tenantId,
            organizationId: school,
            providerAccountRef: 'account-ref-1',
            environment: 'sandbox',
            keys: [],
          },
        },
        Buffer.from('{"type":"email.delivered"}'),
        new Date(),
      ),
    );
  await expect(deliver('a', '2')).resolves.toMatchObject({
    outcome: 'received',
  });
  await expect(deliver('a', '3')).resolves.toMatchObject({
    outcome: 'duplicate',
  });
  await expect(deliver('b', '4')).resolves.toMatchObject({
    outcome: 'conflict',
  });
  expect(
    await db.prisma.provider_callback_receipts.findFirstOrThrow({
      where: { tenant_id: tenantId, provider_event_id: 'delivery-1' },
      select: { state: true, version: true, duplicate_count: true },
    }),
  ).toEqual({ state: 'RECEIVED', version: 1, duplicate_count: 2 });
});
