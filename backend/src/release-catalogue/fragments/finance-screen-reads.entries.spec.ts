import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { FinanceFeePolicyController } from '../../finance/finance-fee-policy.controller';
import { FinanceObligationBatchController } from '../../finance-collection/obligations/finance-obligation-batch.controller';
import { FinanceFeeItemController } from '../../finance-collection/fee-policy/finance-fee-item.controller';
import { FinanceLedgerAllocationController } from '../../finance-collection/ledger/ledger-allocation.controller';
import { FinanceStudentUnpaidInvoicesController } from '../../finance/finance-student-unpaid-invoices.controller';
import { FinanceStudentsController } from '../../finance/finance-students.controller';
import { FinancePaymentsController } from '../../finance/finance-payments.controller';
import { FinancePaymentsExtraController } from '../../finance/finance-payments-extra.controller';
import { FinanceInvoiceOpsController } from '../../finance/finance-invoice-ops.controller';
import { FinanceFeeChoiceController } from '../../finance-collection/choices/finance-fee-choice.controller';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { FINANCE_SCREEN_READ_CATALOGUE_ENTRIES as ROWS } from './finance-screen-reads.entries';

/** B1231: one row per read route of the finance screens, never self-admitting. */
jest.setTimeout(120_000);

function bindingOf(controller: new (...args: never[]) => object, name: string) {
  const handler: unknown = Reflect.get(controller.prototype, name);
  if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
  const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
  const path: string = Reflect.getMetadata(PATH_METADATA, handler);
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the finance screen read catalogue rows (B1231)', () => {
  it('binds each row to the route its controller mounts', () => {
    expect(ROWS.map((row) => row.binding)).toEqual([
      bindingOf(FinanceFeePolicyController, 'getFeePolicy'),
      bindingOf(FinanceObligationBatchController, 'read'),
      bindingOf(FinanceFeePolicyController, 'listFeePolicies'),
      bindingOf(FinanceFeeItemController, 'list'),
      bindingOf(FinanceObligationBatchController, 'items'),
      bindingOf(FinanceLedgerAllocationController, 'list'),
      bindingOf(
        FinanceStudentUnpaidInvoicesController,
        'getStudentUnpaidInvoices',
      ),
      bindingOf(FinanceStudentsController, 'listForStatements'),
      bindingOf(FinancePaymentsController, 'findAllPayments'),
      bindingOf(FinancePaymentsExtraController, 'exportPaymentsPage'),
      bindingOf(FinanceInvoiceOpsController, 'exportInvoices'),
      bindingOf(FinanceStudentsController, 'statement'),
      bindingOf(FinanceFeeChoiceController, 'schools'),
      bindingOf(FinanceFeeChoiceController, 'academicYears'),
      bindingOf(FinanceFeeChoiceController, 'terms'),
      bindingOf(FinanceFeeChoiceController, 'gradeLevels'),
      bindingOf(FinanceFeeChoiceController, 'feeStructures'),
    ]);
  });

  it('is the same row in the shared entries file', () => {
    for (const row of ROWS) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (entry) =>
            entry.catalogue_operation_id === row.catalogue_operation_id,
        ),
      ).toEqual([row]);
    }
  });

  it('is a valid read that no runtime serves without a signed manifest', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const row of ROWS) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(row.boot_rule).toBeUndefined();
      expect(row.deny_only).toBe(true);
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index,
          // Listed by mistake: still refused (deny-only).
          admitted: new Set([row.catalogue_operation_id]),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });
});
