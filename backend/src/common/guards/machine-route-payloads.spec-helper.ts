export const MACHINE_FIXTURE_ID = '00000000-0000-4000-8000-000000000001';

/** Wire DTOs for service-role route probes; no production business effect runs. */
export function machinePayload(
  controller: string,
  handler: string,
): Record<string, unknown> {
  if (controller === 'FileScanResultController')
    return {
      policy_version: 'v1',
      outcome: 'CLEAN',
      evidence_ref: 'fixture:scan',
    };
  if (controller === 'MobileMoneySettlementController')
    return {
      kind: 'fee',
      provider: 'mpesa',
      payment_id: MACHINE_FIXTURE_ID,
      tenant_id: MACHINE_FIXTURE_ID,
      provider_reference: 'fixture',
      processed_at: '2026-12-08T00:00:00Z',
      provider_amount: '1.00',
      provider_currency: 'KES',
      metadata: {},
    };
  if (controller === 'StripeSettlementController') {
    if (handler === 'reserve')
      return { invoice_id: MACHINE_FIXTURE_ID, tenant_id: MACHINE_FIXTURE_ID };
    if (handler === 'reconcile')
      return {
        tenant_id: MACHINE_FIXTURE_ID,
        payment_reference: 'fixture',
        from_status: 'pending',
        status: 'completed',
        provider_amount: '1.00',
        provider_currency: 'KES',
        provider_livemode: false,
        provider_source: 'platform',
      };
    return {
      payment_domain: 'fee',
      payment_id: MACHINE_FIXTURE_ID,
      tenant_id: MACHINE_FIXTURE_ID,
      provider_livemode: false,
      provider_source: 'tenant',
      provider_currency: 'KES',
      event_id: 'fixture',
      effect_type: 'refund',
      effect_id: 'fixture',
      original_amount: '1.00',
      refunded_amount: '1.00',
    };
  }
  return {};
}
