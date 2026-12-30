import 'reflect-metadata';
import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  type Type,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { FinanceAnalyticsController } from './finance-analytics.controller';
import { FinanceBankAccountsController } from './finance-bank-accounts.controller';
import { FinanceDashboardController } from './finance-dashboard.controller';
import { FinanceDocumentsController } from './finance-documents.controller';
import { FinanceFeeReminderTriggerController } from './finance-fee-reminder-trigger.controller';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { FinanceGatewayConfigController } from './finance-gateway-config.controller';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewaySettingsController } from './finance-gateway-settings.controller';
import { FinanceHouseholdsController } from './finance-households.controller';
import { FinanceIdempotencyController } from './finance-idempotency.controller';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceOpsController } from './finance-invoice-ops.controller';
import { FinanceMessageTemplatesController } from './finance-message-templates.controller';
import { FinanceOrgMgmtController } from './finance-org-mgmt.controller';
import { FinancePayerPaymentsController } from './finance-payer-payments.controller';
import { FinancePaymentGatewaysController } from './finance-payment-gateways.controller';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinancePlatformInvoicesController } from './finance-platform-invoices.controller';
import { FinancePlatformWritesController } from './finance-platform-writes.controller';
import { FinanceProcurementController } from './finance-procurement.controller';
import { FinanceReconciliationCandidatesController } from './finance-reconciliation-candidates.controller';
import { FinanceReconciliationController } from './finance-reconciliation.controller';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import { FinanceReportsController } from './finance-reports.controller';
import { FinanceStudentFeesController } from './finance-student-fees.controller';
import { FinanceStudentFinanceController } from './finance-student-finance.controller';
import { FinanceStudentUnpaidInvoicesController } from './finance-student-unpaid-invoices.controller';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceSubscriptionReadsController } from './finance-subscription-reads.controller';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { GATEWAY_CREDENTIAL_FIELDS } from './dto/configure-payment-gateway.dto';
import { LEGACY_PROMPT_ADMISSION_KEY } from './legacy-prompt-admission.guard';
import type { PromptDispatchAdmission } from './prompt-dispatch-admission.helper';
import { DomainException } from '../common/errors/domain.exception';

/** Direct handler tests stand in for the already-completed admission guard. */
const PROMPT_ADMISSION: PromptDispatchAdmission = Object.freeze({
  tenantId: 'tenant-1',
  invoiceId: 'invoice-1',
  decisionId: 'prompt-decision',
  context: Object.freeze({
    organizationId: 'school-1',
    accountRef: '174379',
    environment: 'SANDBOX',
    country: 'KE',
    currency: 'KES',
  }),
});

/**
 * A request that carries no tenant or no actor must be refused at the
 * controller boundary (403 / 401) and must never reach a service as ''.
 * Every collaborator is a stub that throws ServiceCalled when touched.
 */
class ServiceCalled extends Error {}

function failingStub(): unknown {
  const fail = (): never => {
    throw new ServiceCalled('service must not be called');
  };
  const stub = (): unknown =>
    new Proxy(fail, {
      get: (_target, key) =>
        key === 'then' || typeof key === 'symbol' ? undefined : stub(),
      apply: fail,
    });
  return stub();
}

type Handler = (...args: unknown[]) => unknown;

/** Handlers that read neither tenant nor actor from the request. */
const NOT_IDENTITY_BEARING: ReadonlySet<string> = new Set([
  'FinanceReconciliationCandidatesController.quarantinePage',
  'FinanceReportsController.exportReport',
  'FinanceStudentFinanceController.getStudentFinancialSummary',
  'FinanceReconciliationController.matchPayment',
  'FinanceStudentFinanceController.getStudentInvoices',
]);

/** Valid values for slots a handler validates before it reads identity. */
const SLOT_VALUES: Record<string, Record<number, unknown>> = {
  'FinanceDocumentsController.resendSubscriptionInvoice': {
    1: '00000000-0000-4000-8000-000000000001',
    2: `subscription-invoice:${'00000000-0000-4000-8000-000000000001'}:operation-1`,
  },
  'FinancePlatformInvoicesController.resend': {
    1: '00000000-0000-4000-8000-000000000001',
    2: `subscription-invoice:${'00000000-0000-4000-8000-000000000001'}:operation-1`,
  },
  'FinanceGatewayConfigController.getGateway': { 1: 'mpesa' },
  'FinanceGatewayConfigController.setGateway': { 1: 'mpesa' },
  'FinanceGatewaySettingsController.configure': {
    1: '00000000-0000-4000-8000-000000000001',
    2: { [GATEWAY_CREDENTIAL_FIELDS[0]]: 'x' },
  },
};

/** Handlers whose existing guard answers 404 when the actor is absent. */
const ACTOR_NOT_FOUND: ReadonlySet<string> = new Set([]);

function requestSlot(ctor: Type<unknown>, name: string): number {
  const meta: Record<string, { index: number }> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) ?? {};
  const key = Object.keys(meta).find((k) =>
    k.startsWith(`${RouteParamtypes.REQUEST}:`),
  );
  return key === undefined ? -1 : meta[key].index;
}

function routeHandlers(ctor: Type<unknown>): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter((name) => {
    const fn: unknown = ctor.prototype[name];
    return (
      typeof fn === 'function' &&
      Reflect.getMetadata(METHOD_METADATA, fn) !== undefined &&
      Reflect.getMetadata(PATH_METADATA, fn) !== undefined &&
      requestSlot(ctor, name) >= 0 &&
      !NOT_IDENTITY_BEARING.has(`${ctor.name}.${name}`)
    );
  });
}

function build(ctor: Type<unknown>): Record<string, Handler> {
  const deps: unknown[] = (
    Reflect.getMetadata('design:paramtypes', ctor) ?? []
  ).map(() => failingStub());
  return new ctor(...deps) as Record<string, Handler>;
}

/** Calls the handler with the request ONLY in the slot @Req() occupies. */
async function outcome(
  ctor: Type<unknown>,
  name: string,
  user: Record<string, string>,
  withPromptAdmission = true,
): Promise<unknown> {
  const slot = requestSlot(ctor, name);
  const arity: unknown[] =
    Reflect.getMetadata('design:paramtypes', ctor.prototype, name) ?? [];
  const args: unknown[] = Array.from({ length: arity.length }, () => ({}));
  Object.assign(args, SLOT_VALUES[`${ctor.name}.${name}`]);
  args[slot] = {
    user,
    headers: {},
    organizationScope: { tenantWide: true, organizationIds: [] },
    ...(withPromptAdmission &&
    Reflect.getMetadata(LEGACY_PROMPT_ADMISSION_KEY, ctor.prototype[name])
      ? { promptDispatchAdmission: PROMPT_ADMISSION }
      : {}),
  };
  try {
    await (async () => build(ctor)[name](...args))();
    return undefined;
  } catch (err) {
    return err;
  }
}

const CONTROLLERS: Array<[string, Type<unknown>]> = [
  ['FinanceAnalyticsController', FinanceAnalyticsController],
  ['FinanceBankAccountsController', FinanceBankAccountsController],
  ['FinanceDashboardController', FinanceDashboardController],
  ['FinanceDocumentsController', FinanceDocumentsController],
  ['FinanceFeeReminderTriggerController', FinanceFeeReminderTriggerController],
  ['FinanceFeeRemindersController', FinanceFeeRemindersController],
  ['FinanceFeeStructuresController', FinanceFeeStructuresController],
  ['FinanceGatewayConfigController', FinanceGatewayConfigController],
  ['FinanceGatewayPaymentsController', FinanceGatewayPaymentsController],
  ['FinanceGatewaySettingsController', FinanceGatewaySettingsController],
  ['FinanceHouseholdsController', FinanceHouseholdsController],
  ['FinanceIdempotencyController', FinanceIdempotencyController],
  ['FinanceInvoiceActionsController', FinanceInvoiceActionsController],
  ['FinanceInvoiceOpsController', FinanceInvoiceOpsController],
  ['FinanceMessageTemplatesController', FinanceMessageTemplatesController],
  ['FinanceOrgMgmtController', FinanceOrgMgmtController],
  ['FinancePayerPaymentsController', FinancePayerPaymentsController],
  ['FinancePaymentGatewaysController', FinancePaymentGatewaysController],
  ['FinancePaymentsExtraController', FinancePaymentsExtraController],
  ['FinancePlatformInvoicesController', FinancePlatformInvoicesController],
  ['FinancePlatformWritesController', FinancePlatformWritesController],
  ['FinanceProcurementController', FinanceProcurementController],
  [
    'FinanceReconciliationCandidatesController',
    FinanceReconciliationCandidatesController,
  ],
  ['FinanceReconciliationController', FinanceReconciliationController],
  ['FinanceRefundsController', FinanceRefundsController],
  ['FinanceRefundsWorkflowController', FinanceRefundsWorkflowController],
  ['FinanceReportsController', FinanceReportsController],
  ['FinanceStudentFeesController', FinanceStudentFeesController],
  ['FinanceStudentFinanceController', FinanceStudentFinanceController],
  [
    'FinanceStudentUnpaidInvoicesController',
    FinanceStudentUnpaidInvoicesController,
  ],
  ['FinanceStudentsController', FinanceStudentsController],
  ['FinanceSubscriptionReadsController', FinanceSubscriptionReadsController],
  ['FinanceSubscriptionsController', FinanceSubscriptionsController],
];

describe.each(CONTROLLERS)('finance request identity: %s', (_label, ctor) => {
  const handlers = routeHandlers(ctor);

  it('enumerates route handlers that take the request', () => {
    expect(handlers.length).toBeGreaterThan(0);
  });

  it.each(handlers)(
    '%s refuses a request with neither tenant nor actor',
    async (name) => {
      const err = await outcome(ctor, name, {});
      expect(err).not.toBeInstanceOf(ServiceCalled);
      const actorError = ACTOR_NOT_FOUND.has(`${ctor.name}.${name}`)
        ? NotFoundException
        : UnauthorizedException;
      expect([ForbiddenException, actorError]).toContainEqual(
        (err as object | undefined)?.constructor,
      );
    },
  );

  it.each(handlers)(
    '%s answers 403 without a tenant or 401 without an actor, never forwarding an empty id',
    async (name) => {
      const noTenant = await outcome(ctor, name, { sub: 'actor-1' });
      if (!(noTenant instanceof ServiceCalled)) {
        expect(noTenant).toBeInstanceOf(ForbiddenException);
        expect(noTenant).toMatchObject({
          status: 403,
          response: { statusCode: 403, error: 'Forbidden' },
        });
        return;
      }
      const noActor = await outcome(ctor, name, { tenant_id: 'tenant-1' });
      expect(noActor).toBeInstanceOf(UnauthorizedException);
      expect(noActor).toMatchObject({
        status: 401,
        response: { statusCode: 401, error: 'Unauthorized' },
      });
    },
  );
});

describe.each(['mpesa', 'mtn', 'airtel'])(
  'prompt request identity: %s',
  (name) => {
    it('still refuses missing admission with the documented 403 public code and no service effect', async () => {
      const err = await outcome(
        FinanceGatewayPaymentsController,
        name,
        { sub: 'actor-1', tenant_id: 'tenant-1' },
        false,
      );
      expect(err).not.toBeInstanceOf(ServiceCalled);
      expect(err).toBeInstanceOf(DomainException);
      expect(err).toMatchObject({
        status: 403,
        response: { code: 'PROVIDER.OPERATION.NOT_ADMITTED' },
      });
    });
  },
);
