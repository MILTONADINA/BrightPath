import type {
  PlatformPaymentProvider,
  PlatformPaymentRecord,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { refuse } from './platform-payment-helper';

export function assertScope(
  scope: PlatformPaymentScope,
  expected: PlatformPaymentScope,
): void {
  if (
    scope.tenantId !== expected.tenantId ||
    scope.schoolId !== expected.schoolId ||
    scope.paymentId !== expected.paymentId
  )
    refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
}

export function assertRecord(
  scope: PlatformPaymentScope,
  row: PlatformPaymentRecord,
  provider: PlatformPaymentProvider,
): void {
  assertScope(scope, row.expected);
  if (row.provider !== provider.id || row.merchant !== provider.merchant)
    refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
}
