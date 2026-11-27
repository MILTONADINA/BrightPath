import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

/**
 * Reconcile is the documented operator recovery path for a fee payment whose
 * M-Pesa callback was refused or never arrived, so every outcome the write
 * helper can raise is part of its published contract.
 */
export const ApiReconcilePayment = () =>
  applyDecorators(
    ApiOperation({ summary: 'Reconcile a payment with a receipt' }),
    ApiResponse({ status: 201, description: 'Reconcile outcome' }),
    ApiResponse({
      status: 400,
      description: 'Invalid receipt or payment not reconcilable',
    }),
    ApiResponse({
      status: 404,
      description: 'Payment not found in this tenant',
    }),
    ApiResponse({
      status: 409,
      description: 'Receipt already used or payment state conflict',
    }),
  );
