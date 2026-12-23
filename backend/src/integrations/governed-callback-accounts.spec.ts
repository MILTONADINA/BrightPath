import { HttpException, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { PlatformOperatorAuthority } from '../release-control/governed/governed.ports';
import { ProviderCallbackAccountsService } from './governed-callback-accounts.service';
import { governedCallbackRoutes } from './governed-callback-routes.helper';
import { loadGovernedRoutingCandidates } from './governed-callback-routing.helper';
import {
  PROVIDER_CALLBACK_CATALOGUE,
  ProviderOperationContract,
} from './provider-callback-contract.helper';

const TENANT_A = randomUUID();
const TENANT_B = randomUUID();
const SCHOOL_A = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const OPERATION = 'payment.fixture';

const named: PlatformOperatorAuthority = {
  isNamedOperator: async (person) => [DRAFTER, APPROVER].includes(person),
};

function setup(operators: PlatformOperatorAuthority | undefined = named) {
  const tables = {
    tenants: new MemoryTable([], () => ({})),
    organizations: new MemoryTable(),
    provider_operation_contracts: new MemoryTable(),
    provider_callback_accounts: new MemoryTable(),
  };
  tables.tenants.rows.push({ id: TENANT_A }, { id: TENANT_B });
  tables.organizations.rows.push({ id: SCHOOL_A, tenant_id: TENANT_A });
  tables.provider_operation_contracts.rows.push({
    provider_operation: OPERATION,
  });
  const db = governedMemory(tables);
  const prisma = asPrisma(db);
  const service = new ProviderCallbackAccountsService(
    prisma,
    new GovernedRecords(prisma),
    operators,
  );
  return { db, prisma, service };
}

const body = (over: Record<string, unknown> = {}) => ({
  providerOperation: OPERATION,
  environment: 'sandbox' as const,
  providerAccountRef: 'acct-1',
  tenantId: TENANT_A,
  organizationId: SCHOOL_A,
  keyRefs: ['key-ref-1'],
  enabled: true,
  ...over,
});

/** As a route would: the target from the path, the rest from the body. */
const draftOf = (
  service: ProviderCallbackAccountsService,
  actor: string,
  intent: string,
  { tenantId, organizationId, ...dto }: ReturnType<typeof body>,
) => service.draft(actor, intent, { tenantId, organizationId }, dto);

const keys = {
  resolveKeys: async (_o: string, _a: string, _e: string, refs: string[]) =>
    refs.map((keyId) => ({ keyId, secret: Buffer.from('k') })),
};
const contract: ProviderOperationContract = {
  ...PROVIDER_CALLBACK_CATALOGUE[0],
  providerOperation: OPERATION,
  maxActiveKeys: 2,
};

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

async function publish(
  s: ReturnType<typeof setup>,
  over: Record<string, unknown> = {},
) {
  const draft = await draftOf(s.service, DRAFTER, randomUUID(), body(over));
  return s.service.publish(APPROVER, randomUUID(), draft.id);
}

/** The same operation under a contract whose requests name their account. */
const namedAccount: ProviderOperationContract = {
  ...contract,
  headers: PROVIDER_CALLBACK_CATALOGUE[1].headers,
};

const routes = (
  s: ReturnType<typeof setup>,
  operationContract = contract,
  headers: Record<string, string> = {},
) =>
  loadGovernedRoutingCandidates(
    s.prisma,
    keys,
    operationContract,
    governedCallbackRoutes(s.prisma),
    headers,
  );

/** A hundred published routes that sort ahead of the one a test looks for. */
async function fillBound(s: ReturnType<typeof setup>) {
  for (let i = 0; i < 100; i += 1)
    await publish(s, { providerAccountRef: `acct-${i}` });
}

describe('J139 governed provider callback accounts', () => {
  it('GR-AC2 draft, publish and supersede; earlier versions are kept', async () => {
    const s = setup();
    await publish(s);
    await publish(s, { keyRefs: ['key-ref-2'] });
    expect((await routes(s))[0].keys[0].keyId).toBe('key-ref-2');
    expect(s.db.platform_record_drafts.rows.map((r) => r.version)).toEqual([
      1, 2,
    ]);
  });

  it('GR-AC2 the drafter cannot publish', async () => {
    const s = setup();
    const draft = await draftOf(s.service, DRAFTER, randomUUID(), body());
    expect(await code(s.service.publish(DRAFTER, randomUUID(), draft.id))).toBe(
      'GOVERNED_SELF_APPROVAL_REFUSED',
    );
  });

  it('GR-AC2 a person nobody named is refused; the default port refuses all', async () => {
    const s = setup();
    expect(
      await code(draftOf(s.service, randomUUID(), randomUUID(), body())),
    ).toBe('GOVERNED_OPERATOR_NOT_NAMED');
    const draft = await draftOf(s.service, DRAFTER, randomUUID(), body());
    expect(
      await code(s.service.publish(randomUUID(), randomUUID(), draft.id)),
    ).toBe('GOVERNED_OPERATOR_NOT_NAMED');
    const prisma = s.prisma;
    const unbound = new ProviderCallbackAccountsService(
      prisma,
      new GovernedRecords(prisma),
    );
    expect(await code(draftOf(unbound, DRAFTER, randomUUID(), body()))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
    expect(await code(unbound.list(DRAFTER, {}))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
  });

  it('GR-AC3 a draft is never routed and none in force behaves as today', async () => {
    const s = setup();
    await draftOf(s.service, DRAFTER, randomUUID(), body());
    expect(await routes(s)).toEqual([]);
    s.db.provider_callback_accounts.rows.push({
      id: randomUUID(),
      tenant_id: TENANT_A,
      organization_id: null,
      provider_operation: OPERATION,
      provider_account_ref: 'legacy',
      environment: 'sandbox',
      key_refs: ['legacy-key'],
      enabled: true,
    });
    expect((await routes(s)).map((r) => r.providerAccountRef)).toEqual([
      'legacy',
    ]);
  });

  it('GR-AC3 an unpublished newer draft does not replace the version in force', async () => {
    const s = setup();
    await publish(s);
    await draftOf(
      s.service,
      DRAFTER,
      randomUUID(),
      body({ keyRefs: ['unpublished'] }),
    );
    expect((await routes(s))[0].keys[0].keyId).toBe('key-ref-1');
  });

  it('GR-05 a row with an unknown environment or no resolvable key is no candidate', async () => {
    const s = setup();
    const row = (environment: string, key_refs: string[]) => ({
      id: randomUUID(),
      tenant_id: TENANT_A,
      organization_id: null,
      provider_operation: OPERATION,
      provider_account_ref: environment,
      environment,
      key_refs,
      enabled: true,
    });
    s.db.provider_callback_accounts.rows.push(
      row('staging', ['k']),
      row('sandbox', []),
    );
    expect(await routes(s)).toEqual([]);
  });

  it('GR-05 a published retirement removes the route, legacy row included', async () => {
    const s = setup();
    s.db.provider_callback_accounts.rows.push({
      id: randomUUID(),
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      provider_operation: OPERATION,
      provider_account_ref: 'acct-1',
      environment: 'sandbox',
      key_refs: ['legacy-key'],
      enabled: true,
    });
    await publish(s, { enabled: false });
    expect(await routes(s)).toEqual([]);
  });

  it('GR-AC4 another tenant cannot take a route or name a school it does not own', async () => {
    const s = setup();
    await publish(s);
    expect(
      await code(
        draftOf(
          s.service,
          DRAFTER,
          randomUUID(),
          body({ tenantId: TENANT_B, organizationId: undefined }),
        ),
      ),
    ).toBe('CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT');
    expect(
      await code(
        draftOf(
          s.service,
          DRAFTER,
          randomUUID(),
          body({ tenantId: TENANT_B, providerAccountRef: 'acct-2' }),
        ),
      ),
    ).toBe('CALLBACK_ACCOUNT_SCOPE_UNKNOWN');
  });

  it('GR-05 two tenants draft one route: only the first publication takes it', async () => {
    const s = setup();
    const first = await draftOf(s.service, DRAFTER, randomUUID(), body());
    const second = await draftOf(
      s.service,
      DRAFTER,
      randomUUID(),
      body({ tenantId: TENANT_B, organizationId: undefined }),
    );
    await s.service.publish(APPROVER, randomUUID(), first.id);
    expect(
      await code(s.service.publish(APPROVER, randomUUID(), second.id)),
    ).toBe('CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT');
    expect((await routes(s))[0].tenantId).toBe(TENANT_A);
  });

  it('GR-05 a legacy row of another tenant also holds its route; unknown operation and tenant are refused', async () => {
    const s = setup();
    s.db.provider_callback_accounts.rows.push({
      tenant_id: TENANT_B,
      provider_operation: OPERATION,
      provider_account_ref: 'acct-1',
      environment: 'sandbox',
    });
    const draft = (over: Record<string, unknown>) =>
      code(draftOf(s.service, DRAFTER, randomUUID(), body(over)));
    expect(await draft({})).toBe('CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT');
    expect(await draft({ providerOperation: 'unknown.operation' })).toBe(
      'CALLBACK_OPERATION_UNKNOWN',
    );
    expect(await draft({ tenantId: randomUUID() })).toBe(
      'CALLBACK_ACCOUNT_SCOPE_UNKNOWN',
    );
  });

  it('GR-AC5 a replayed key is applied once; other content under it is refused', async () => {
    const s = setup();
    const intent = randomUUID();
    const first = await draftOf(s.service, DRAFTER, intent, body());
    const again = await draftOf(s.service, DRAFTER, intent, body());
    expect(again.id).toBe(first.id);
    expect(
      await code(draftOf(s.service, DRAFTER, intent, body({ keyRefs: ['x'] }))),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    const publishIntent = randomUUID();
    await s.service.publish(APPROVER, publishIntent, first.id);
    const replay = await s.service.publish(APPROVER, publishIntent, first.id);
    expect(replay.publishedBy).toBe(APPROVER);
    expect(s.db.platform_record_publications.rows).toHaveLength(1);
    expect(
      await code(s.service.publish(APPROVER, randomUUID(), first.id)),
    ).toBe('GOVERNED_ALREADY_PUBLISHED');
    const second = await draftOf(s.service, DRAFTER, randomUUID(), body());
    expect(
      await code(s.service.publish(APPROVER, publishIntent, second.id)),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
  });

  it('GR-03 a replayed draft answers after another tenant took the route', async () => {
    const s = setup();
    const intent = randomUUID();
    const first = await draftOf(s.service, DRAFTER, intent, body());
    await publish(s, { tenantId: TENANT_B, organizationId: undefined });
    expect((await draftOf(s.service, DRAFTER, intent, body())).id).toBe(
      first.id,
    );
    expect(await code(draftOf(s.service, DRAFTER, randomUUID(), body()))).toBe(
      'CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT',
    );
  });

  it('GR-05 a route past the 100-candidate bound is found by its account', async () => {
    const s = setup();
    await fillBound(s);
    await publish(s, { providerAccountRef: 'zz-published' });
    s.db.provider_callback_accounts.rows.push({
      provider_operation: OPERATION,
      enabled: true,
      tenant_id: TENANT_A,
      organization_id: null,
      provider_account_ref: 'zz-legacy',
      environment: 'sandbox',
      key_refs: ['legacy-ref'],
    });
    for (const account of ['zz-published', 'zz-legacy'])
      expect(
        (await routes(s, namedAccount, { 'x-bp-account': account })).map(
          (r) => r.providerAccountRef,
        ),
      ).toEqual([account]);
  });

  it('GR-05 routes cut by the bound are logged, never dropped silently', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const s = setup();
    await fillBound(s);
    await publish(s, { providerAccountRef: 'zz-published' });
    expect(await routes(s)).toHaveLength(100);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining(OPERATION));
    logged.mockRestore();
  });

  it('GR-05 a legacy read that stops at the bound is logged', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const s = setup();
    for (let i = 0; i < 100; i += 1)
      s.db.provider_callback_accounts.rows.push({
        provider_operation: OPERATION,
        enabled: true,
        tenant_id: TENANT_A,
        organization_id: null,
        provider_account_ref: `legacy-${i}`,
        environment: 'sandbox',
        // One key no longer resolves: the cut is by rows read all the same.
        key_refs: i === 0 ? [] : ['legacy-ref'],
      });
    expect(await routes(s)).toHaveLength(99);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining(OPERATION));
    logged.mockRestore();
  });

  it('GR-03 an older draft cannot be published over a newer version', async () => {
    const s = setup();
    const old = await draftOf(s.service, DRAFTER, randomUUID(), body());
    await publish(s, { keyRefs: ['newer'] });
    expect(await code(s.service.publish(APPROVER, randomUUID(), old.id))).toBe(
      'GOVERNED_VERSION_STALE',
    );
    expect(
      await code(s.service.publish(APPROVER, randomUUID(), randomUUID())),
    ).toBe('GOVERNED_RECORD_NOT_FOUND');
  });

  it('GR-AC5 the list is keyset paged', async () => {
    const s = setup();
    for (const ref of ['a', 'b', 'c'])
      await draftOf(
        s.service,
        DRAFTER,
        randomUUID(),
        body({ providerAccountRef: ref }),
      );
    const first = await s.service.list(APPROVER, { limit: 2 });
    expect(first.items).toHaveLength(2);
    const rest = await s.service.list(APPROVER, {
      limit: 2,
      after: first.nextCursor ?? undefined,
    });
    expect(rest.items).toHaveLength(1);
    expect(rest.nextCursor).toBeNull();
  });
});
