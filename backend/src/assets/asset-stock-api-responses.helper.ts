import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

/**
 * POST /assets/stores/transactions responses. The legacy writer refuses a
 * withdrawal that would go negative or issue expired stock
 * (assertNotIssuingExpiredStock, 422 STOCK.LOT.EXPIRED).
 */
export function ApiStoreTransactionCreated() {
  return applyDecorators(
    ApiResponse({ status: 201, description: 'Transaction recorded' }),
    ApiResponse({
      status: 422,
      description: 'STOCK.BALANCE.NEGATIVE, STOCK.LOT.EXPIRED',
    }),
  );
}
