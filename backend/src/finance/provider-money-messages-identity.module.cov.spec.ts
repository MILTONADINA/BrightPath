import { PROVIDER_ENTITLEMENT_PORTS } from './provider-operation-dispatch.helper';
import { ProviderMoneyMessagesIdentityModule } from './provider-money-messages-identity.module';

describe('ProviderMoneyMessagesIdentityModule', () => {
  it('pairs the payout and mandate ports', () => {
    const providers = Reflect.getMetadata(
      'providers',
      ProviderMoneyMessagesIdentityModule,
    ) as Array<{
      provide?: unknown;
      useFactory?: (payout: string, mandate: string) => unknown;
    }>;
    const factory = providers.find(
      (p) => p.provide === PROVIDER_ENTITLEMENT_PORTS,
    )?.useFactory;
    expect(factory!('payout-port', 'mandate-port')).toEqual({
      payout: 'payout-port',
      mandate: 'mandate-port',
    });
  });
});
