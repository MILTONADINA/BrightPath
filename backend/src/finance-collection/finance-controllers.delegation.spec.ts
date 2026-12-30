import { ForbiddenException } from '@nestjs/common';
import { FinanceWaiverController } from './finance-waiver.controller';
import { FinanceDisputeController } from './finance-dispute.controller';
import { FinanceFeeItemController } from './fee-policy/finance-fee-item.controller';
import { FinanceDuePolicyController } from './due-policy/finance-due-policy.controller';
import { FinanceObligationBatchController } from './obligations/finance-obligation-batch.controller';
import { FinanceLedgerCreditController } from './ledger/ledger-credit.controller';
import { FinanceLedgerReversalController } from './ledger/ledger-reversal.controller';
import { FinanceLedgerAllocationController } from './ledger/ledger-allocation.controller';
import { FinanceLedgerReadModelController } from './ledger/ledger-read-model.controller';
import { ProviderIntentController } from './provider/provider-intent.controller';
import { ProviderReconcileController } from './provider/provider-reconcile.controller';

const T = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const ID = '33333333-3333-4333-8333-333333333333';
const SCOPE = { tenantWide: false, organizationIds: ['s1'] };
const NO_SCOPE = { tenantWide: false, organizationIds: [] };
const dto = { marker: 'dto' };
const query = { marker: 'query' };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: ACTOR, tenant_id: T },
    organizationScope: SCOPE,
    ...over,
  }) as never;

type Case = {
  name: string;
  ctl: new (s: never) => any;
  method: string;
  svc: string;
  args: unknown[];
  expected: unknown[];
};

// [controller, controller method, service method, handler args (req appended), expected service args]
const cases: Case[] = [
  {
    name: 'waiver request',
    ctl: FinanceWaiverController,
    method: 'request',
    svc: 'request',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'waiver decide',
    ctl: FinanceWaiverController,
    method: 'decide',
    svc: 'decide',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'waiver list',
    ctl: FinanceWaiverController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'dispute open',
    ctl: FinanceDisputeController,
    method: 'open',
    svc: 'open',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'dispute resolve',
    ctl: FinanceDisputeController,
    method: 'resolve',
    svc: 'resolve',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'dispute list',
    ctl: FinanceDisputeController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'fee item create',
    ctl: FinanceFeeItemController,
    method: 'create',
    svc: 'create',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'fee item supersede',
    ctl: FinanceFeeItemController,
    method: 'supersede',
    svc: 'supersede',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'fee item list',
    ctl: FinanceFeeItemController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'due policy record',
    ctl: FinanceDuePolicyController,
    method: 'record',
    svc: 'record',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'due policy current',
    ctl: FinanceDuePolicyController,
    method: 'current',
    svc: 'current',
    args: [{ organization_id: 'org-9' }],
    expected: [T, SCOPE, 'org-9'],
  },
  {
    name: 'due policy evaluate',
    ctl: FinanceDuePolicyController,
    method: 'evaluate',
    svc: 'evaluate',
    args: [ID],
    expected: [T, SCOPE, ID],
  },
  {
    name: 'obligation batch create',
    ctl: FinanceObligationBatchController,
    method: 'create',
    svc: 'create',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'obligation batch resume',
    ctl: FinanceObligationBatchController,
    method: 'resume',
    svc: 'resume',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR],
  },
  {
    name: 'obligation batch read',
    ctl: FinanceObligationBatchController,
    method: 'read',
    svc: 'read',
    args: [ID],
    expected: [T, SCOPE, ID],
  },
  {
    name: 'obligation batch items',
    ctl: FinanceObligationBatchController,
    method: 'items',
    svc: 'items',
    args: [ID, query],
    expected: [ID, T, SCOPE, query],
  },
  {
    name: 'credit request',
    ctl: FinanceLedgerCreditController,
    method: 'request',
    svc: 'request',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'credit decide',
    ctl: FinanceLedgerCreditController,
    method: 'decide',
    svc: 'decide',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'credit list',
    ctl: FinanceLedgerCreditController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'reversal request',
    ctl: FinanceLedgerReversalController,
    method: 'request',
    svc: 'request',
    args: [dto],
    expected: [T, SCOPE, ACTOR, dto],
  },
  {
    name: 'reversal decide',
    ctl: FinanceLedgerReversalController,
    method: 'decide',
    svc: 'decide',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'reversal list',
    ctl: FinanceLedgerReversalController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'allocate',
    ctl: FinanceLedgerAllocationController,
    method: 'allocate',
    svc: 'allocate',
    args: [ID, dto],
    expected: [ID, T, SCOPE, ACTOR, dto],
  },
  {
    name: 'allocation list',
    ctl: FinanceLedgerAllocationController,
    method: 'list',
    svc: 'list',
    args: [ID, query],
    expected: [ID, T, SCOPE, query],
  },
  {
    name: 'balance',
    ctl: FinanceLedgerReadModelController,
    method: 'balance',
    svc: 'balance',
    args: [ID],
    expected: [ID, T, SCOPE],
  },
  {
    name: 'receipt',
    ctl: FinanceLedgerReadModelController,
    method: 'receipt',
    svc: 'receipt',
    args: [ID],
    expected: [ID, T, SCOPE],
  },
  {
    name: 'reconciliation',
    ctl: FinanceLedgerReadModelController,
    method: 'reconciliation',
    svc: 'reconciliation',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'provider initiate',
    ctl: ProviderIntentController,
    method: 'initiate',
    svc: 'initiate',
    args: [dto, 'idem-1'],
    expected: [T, SCOPE, ACTOR, 'idem-1', dto],
  },
  {
    name: 'provider read',
    ctl: ProviderIntentController,
    method: 'read',
    svc: 'read',
    args: [{ id: ID }],
    expected: [T, SCOPE, ID],
  },
  {
    name: 'reconcile list',
    ctl: ProviderReconcileController,
    method: 'list',
    svc: 'list',
    args: [query],
    expected: [T, SCOPE, query],
  },
  {
    name: 'reconcile one',
    ctl: ProviderReconcileController,
    method: 'reconcile',
    svc: 'reconcile',
    args: [{ id: ID }, dto, 'idem-2'],
    expected: [T, SCOPE, ACTOR, ID, 'idem-2', dto],
  },
];

describe('finance controllers delegate with server-derived tenant, scope and actor', () => {
  it.each(cases)('$name', async (c) => {
    const service = { [c.svc]: jest.fn().mockResolvedValue({ ok: c.name }) };
    const controller = new c.ctl(service as never);
    await expect(controller[c.method](...c.args, req())).resolves.toEqual({
      ok: c.name,
    });
    expect(service[c.svc]).toHaveBeenCalledTimes(1);
    expect(service[c.svc]).toHaveBeenCalledWith(...c.expected);
  });

  it.each(cases)(
    '$name: a request with no organization scope gets an empty scope, never a wildcard',
    async (c) => {
      const service = { [c.svc]: jest.fn().mockResolvedValue(undefined) };
      await new c.ctl(service as never)[c.method](
        ...c.args,
        req({ organizationScope: undefined }),
      );
      const passed = service[c.svc].mock.calls[0];
      const scopeArg = passed.find(
        (a: unknown) =>
          a && typeof a === 'object' && 'tenantWide' in (a as object),
      );
      expect(scopeArg).toEqual(NO_SCOPE);
    },
  );

  it.each(cases)(
    '$name: refuses an unauthenticated request before reaching the service',
    async (c) => {
      const service = { [c.svc]: jest.fn() };
      const controller = new c.ctl(service as never);
      const call = () =>
        controller[c.method](...c.args, {
          user: undefined,
          organizationScope: SCOPE,
        });
      let failure: unknown;
      try {
        await call();
      } catch (e) {
        failure = e;
      }
      expect(failure).toBeInstanceOf(ForbiddenException);
      expect(service[c.svc]).not.toHaveBeenCalled();
    },
  );
});
