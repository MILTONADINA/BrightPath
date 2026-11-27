import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';
import {
  INBOUND_PROVIDER_CALLBACK_ENDPOINTS,
  InboundProviderCallbackSeparationGuard,
} from './inbound-provider-callback-separation.guard';

describe('FR-009 inbound provider webhooks are not the tenant webhook feature', () => {
  it('FR-009 BP-BLUEPRINT-0461-001: names every inbound provider callback entry point (O-55-6 route scan)', () => {
    expect(INBOUND_PROVIDER_CALLBACK_ENDPOINTS.map((e) => e.name)).toEqual([
      'mpesa-webhook',
      'mtn-webhook',
      'airtel-webhook',
      'stripe-webhook',
      'whatsapp-webhook',
      'POST /internal/mobile-money/settle',
    ]);
  });

  it('FR-009 BP-BLUEPRINT-0461-001: the NestJS settlement callback runs the separation guard before its own authentication', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      MobileMoneySettlementController,
    ) as unknown[];
    expect(guards[0]).toBe(InboundProviderCallbackSeparationGuard);
    expect(guards.length).toBeGreaterThan(1);
  });

  it('FR-009 BP-BLUEPRINT-0461-001: no inbound endpoint lists a tenant webhook secret among its provider secrets', () => {
    expect(
      Array.from(INBOUND_PROVIDER_CALLBACK_ENDPOINTS).length,
    ).toBeGreaterThan(0);
    for (const e of INBOUND_PROVIDER_CALLBACK_ENDPOINTS) {
      for (const s of e.providerSecrets)
        expect(s).not.toMatch(/whsec|WEBHOOK_SIGNING/i);
    }
  });
});
