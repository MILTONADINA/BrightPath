import { RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  FINANCE_COLLECTION_REQUIREMENT_KEY,
  FinanceCollectionApplicabilityGuard,
} from '../finance-collection/applicability/finance-collection-applicability.guard';
import { FinanceCollectionOperationContractGuard } from '../finance-collection/contracts/finance-collection-operation-contract.guard';
import {
  FINANCE_COLLECTION_CAPABILITY_KEY,
  FinanceCollectionCapabilityGuard,
} from '../finance-collection/finance-collection-capability.guard';
import { FinanceRefundsLedgerController } from './finance-refunds-ledger.controller';
import {
  FinanceLedgerRefundPageDto,
  FinanceLedgerRefundResponseDto,
} from './dto/finance-refunds-ledger.dto';

/**
 * FR-029 / BP-PAYMENT-REFUND-001 route surface. This spec pins what the
 * controller must declare so the refund can never be reached through a weaker
 * gate than its sibling ledger transitions: the requirement row, the full
 * guard stack in order, the request/approve capability split, the declared
 * response DTOs and the absence of any delete route.
 */

const proto = FinanceRefundsLedgerController.prototype;
const ROOT = '/finance/refunds';

function route(name: keyof FinanceRefundsLedgerController) {
  const handler = proto[name];
  const method = Reflect.getMetadata(METHOD_METADATA, handler);
  const path = Reflect.getMetadata(PATH_METADATA, handler);
  const joined = `${ROOT}/${path}`.replace(/\/+/g, '/');
  return {
    method: RequestMethod[method as number],
    path: joined.length > 1 ? joined.replace(/\/$/, '') : joined,
  };
}

function capability(name: keyof FinanceRefundsLedgerController) {
  return Reflect.getMetadata(FINANCE_COLLECTION_CAPABILITY_KEY, proto[name]);
}

function responses(name: keyof FinanceRefundsLedgerController) {
  return Reflect.getMetadata(DECORATORS.API_RESPONSE, proto[name]);
}

describe('FR-029 / BP-PAYMENT-REFUND-001 controller surface', () => {
  it('FR-029 / BP-PAYMENT-REFUND-001 exposes request, decision and list at the paths the requirement names, and no delete', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, FinanceRefundsLedgerController),
    ).toBe('finance/refunds');
    expect(route('request')).toEqual({
      method: 'POST',
      path: '/finance/refunds',
    });
    expect(route('decide')).toEqual({
      method: 'POST',
      path: '/finance/refunds/:id/decision',
    });
    expect(route('list')).toEqual({ method: 'GET', path: '/finance/refunds' });
    const verbs = Object.getOwnPropertyNames(proto)
      .filter(
        (name) =>
          Reflect.getMetadata(METHOD_METADATA, proto[name]) !== undefined,
      )
      .map(
        (name) =>
          RequestMethod[Reflect.getMetadata(METHOD_METADATA, proto[name])],
      );
    expect(verbs).toEqual(['POST', 'POST', 'GET']);
    expect(verbs).not.toContain('DELETE');
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 serves the BP-PAYMENT-REFUND-001 row behind the ledger guard stack, contract and applicability first', () => {
    expect(
      Reflect.getMetadata(
        FINANCE_COLLECTION_REQUIREMENT_KEY,
        FinanceRefundsLedgerController,
      ),
    ).toBe('BP-PAYMENT-REFUND-001');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, FinanceRefundsLedgerController),
    ).toEqual([
      FinanceCollectionOperationContractGuard,
      SupabaseGuard,
      FinanceCollectionApplicabilityGuard,
      FinanceCollectionCapabilityGuard,
    ]);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 binds request to finance.refund.request, the decision to the APPROVE duty of finance.refund.approve, and the list to finance.adjustment.read', () => {
    expect(capability('request')).toBe('finance.refund.request');
    expect(capability('decide')).toEqual({
      capability: 'finance.refund.approve',
      duty: 'APPROVE',
    });
    expect(capability('list')).toBe('finance.adjustment.read');
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 declares a concrete response DTO for every route and documents money as exact strings', () => {
    expect(responses('request')?.['201']).toMatchObject({
      type: FinanceLedgerRefundResponseDto,
    });
    expect(responses('decide')?.['200']).toMatchObject({
      type: FinanceLedgerRefundResponseDto,
    });
    expect(responses('list')?.['200']).toMatchObject({
      type: FinanceLedgerRefundPageDto,
    });
    for (const field of ['amount', 'currency', 'destination_kind']) {
      const declared = Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        FinanceLedgerRefundResponseDto.prototype,
        field,
      );
      // A money or closed-vocabulary field is declared as a string, never a number.
      expect([String, 'string']).toContain(declared.type);
    }
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 declares no capability at class level, so every handler names its own duty', () => {
    expect(
      new Reflector().getAllAndOverride(FINANCE_COLLECTION_CAPABILITY_KEY, [
        FinanceRefundsLedgerController,
      ]),
    ).toBeUndefined();
  });
});
