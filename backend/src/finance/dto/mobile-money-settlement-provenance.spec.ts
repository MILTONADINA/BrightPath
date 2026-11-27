import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  MobileMoneySettlementDto,
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
} from './mobile-money-settlement.dto';

const base = {
  kind: MobileMoneySettlementKind.FEE,
  payment_id: '3f2b8c1e-4d5a-4e6f-8a7b-9c0d1e2f3a4b',
  tenant_id: '4a3b8c1e-4d5a-4e6f-8a7b-9c0d1e2f3a4b',
  provider_reference: 'ABC123',
  processed_at: '2026-11-01T10:00:00.000Z',
  provider_amount: '100.00',
  provider_currency: 'KES',
  metadata: {},
};
const errorsFor = (over: Record<string, unknown>) =>
  validateSync(plainToInstance(MobileMoneySettlementDto, { ...base, ...over }));
const provenanceMessages = (over: Record<string, unknown>) =>
  errorsFor(over).flatMap((e) => Object.values(e.constraints ?? {}));

describe('mobile-money settlement provider provenance', () => {
  it('accepts a mobile-money provider that carries no Stripe provenance', () => {
    expect(
      errorsFor({ provider: MobileMoneySettlementProvider.MPESA }),
    ).toHaveLength(0);
  });

  it('refuses Stripe provenance fields on a non-Stripe provider', () => {
    expect(
      provenanceMessages({ provider: 'mpesa', provider_source: 'tenant' }),
    ).toContain('provider provenance does not match the settlement provider');
    expect(
      provenanceMessages({ provider: 'mtn', provider_livemode: true }),
    ).toContain('provider provenance does not match the settlement provider');
  });

  it('accepts Stripe only as tenant-sourced FEE capture with an explicit livemode flag', () => {
    expect(
      errorsFor({
        provider: 'stripe',
        provider_source: 'tenant',
        provider_livemode: false,
      }),
    ).toHaveLength(0);
  });

  it('refuses Stripe subscription capture, a missing source/livemode, and a platform source', () => {
    const msg = 'provider provenance does not match the settlement provider';
    expect(
      provenanceMessages({
        provider: 'stripe',
        kind: 'subscription',
        provider_source: 'tenant',
        provider_livemode: true,
        metadata: undefined,
      }),
    ).toContain(msg);
    expect(
      errorsFor({ provider: 'stripe', provider_livemode: true }).length,
    ).toBeGreaterThan(0);
    expect(
      errorsFor({ provider: 'stripe', provider_source: 'tenant' }).length,
    ).toBeGreaterThan(0);
    expect(
      errorsFor({
        provider: 'stripe',
        provider_source: 'platform',
        provider_livemode: true,
      }).length,
    ).toBeGreaterThan(0);
  });
});
