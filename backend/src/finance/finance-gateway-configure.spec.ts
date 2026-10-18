import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { FinanceGatewaySettingsController } from './finance-gateway-settings.controller';
import { assertConfigurableGatewayPayload } from './gateway-config-payload.helper';

/**
 * The body metatype is read off the ROUTE, not asserted from source text: when
 * the parameter was `Record<string, unknown>` TypeScript emitted the built-in
 * `Object`, which `ValidationPipe.toValidate()` skips — so the global
 * whitelist/forbidNonWhitelisted pipe never ran on this route at all. Feeding
 * bodies through the real pipe with the real metatype therefore fails the
 * moment the binding regresses.
 */
const configureBodyMetatype = () =>
  (
    Reflect.getMetadata(
      'design:paramtypes',
      FinanceGatewaySettingsController.prototype,
      'configure',
    ) as unknown[]
  )[2] as new () => unknown;

// The same options app-setup.ts installs globally.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const through = (body: unknown) =>
  pipe.transform(body, {
    type: 'body',
    metatype: configureBodyMetatype(),
  });

describe('POST finance/payment-gateways/:gatewayId/configure — body validation', () => {
  describe('the request body is validated at all', () => {
    it('rejects an attacker-chosen key instead of storing it verbatim', async () => {
      await expect(
        through({ api_key: 'dummy-key', tenant_id: 'other-tenant' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a collection_url aimed at the cloud metadata endpoint', async () => {
      // getForTenant() spreads this blob LAST, so the value would override the
      // validated settings and steer the outbound request-to-pay POST (bearer
      // token + payer MSISDN) at the attacker's host.
      await expect(
        through({
          api_key: 'dummy-key',
          collection_url: 'http://169.254.169.254/latest/meta-data/',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it.each([
      ['plain http', 'http://collect.example.com/pay'],
      ['loopback literal', 'https://127.0.0.1/pay'],
      ['private literal', 'https://10.0.0.5/pay'],
      ['metadata literal', 'https://169.254.169.254/pay'],
      ['ipv6 mapped loopback', 'https://[::ffff:7f00:1]/pay'],
      ['embedded credentials', 'https://someone:token@collect.example.com/pay'],
      ['not a url', 'collect.example.com'],
    ])('rejects a collection_url that is %s', async (_label, url) => {
      await expect(
        through({ api_key: 'dummy-key', collection_url: url }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a settlement currency that is not an ISO 4217 code', async () => {
      await expect(
        through({ api_key: 'dummy-key', currency: 'Kenyan Shillings' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a blank credential that would be stored as a configured secret', async () => {
      await expect(through({ secret_key: '' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  // INV-SEC-003 — the guard must still admit the legitimate configurations.
  describe('preservation: real provider configurations still pass', () => {
    it('accepts an M-Pesa credential set', async () => {
      await expect(
        through({
          consumer_key: 'dummy-consumer-key',
          consumer_secret: 'dummy-consumer-secret',
          business_shortcode: '174379',
          passkey: 'dummy-passkey',
          is_sandbox: true,
        }),
      ).resolves.toEqual({
        consumer_key: 'dummy-consumer-key',
        consumer_secret: 'dummy-consumer-secret',
        business_shortcode: '174379',
        passkey: 'dummy-passkey',
        is_sandbox: true,
      });
    });

    it('accepts a Stripe credential set', async () => {
      await expect(
        through({
          publishable_key: 'dummy-publishable',
          secret_key: 'dummy-secret',
          webhook_secret: 'dummy-webhook',
          is_test_mode: false,
        }),
      ).resolves.toMatchObject({ secret_key: 'dummy-secret' });
    });

    it('accepts an MTN/Airtel mobile-money credential set', async () => {
      await expect(
        through({
          api_key: 'dummy-key',
          subscription_key: 'dummy-subscription',
          collection_url:
            'https://sandbox.momodeveloper.mtn.com/collection/v1_0/requesttopay',
          currency: 'KES',
        }),
      ).resolves.toMatchObject({ currency: 'KES' });
    });
  });

  describe('an empty configuration must not silently erase stored credentials', () => {
    it('rejects an empty body', () => {
      // The service re-encrypts whatever it receives OVER config_encrypted with
      // no merge, and is_configured is derived from ciphertext length — so the
      // ciphertext of {} still reported the gateway as configured.
      expect(() => assertConfigurableGatewayPayload({} as never)).toThrow(
        BadRequestException,
      );
    });

    it('rejects a body carrying only environment flags', () => {
      expect(() =>
        assertConfigurableGatewayPayload({ is_sandbox: true } as never),
      ).toThrow(BadRequestException);
    });

    it('passes a credential-bearing payload through unchanged', () => {
      expect(
        assertConfigurableGatewayPayload({
          api_key: 'dummy-key',
          is_sandbox: true,
        } as never),
      ).toEqual({ api_key: 'dummy-key', is_sandbox: true });
    });

    it('drops undefined keys rather than storing them as nulls', () => {
      expect(
        assertConfigurableGatewayPayload({
          api_key: 'dummy-key',
          secret_key: undefined,
        } as never),
      ).toEqual({ api_key: 'dummy-key' });
    });
  });
});
