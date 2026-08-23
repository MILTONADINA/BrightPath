import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { isBlockedAddress } from '../../common/ssrf-guard';

/**
 * A provider endpoint an admin may store on a gateway row.
 *
 * The stored value is later used as the target of a server-side `axios.post`
 * that carries the gateway bearer token and the payer's phone/amount
 * (`momo-request-to-pay.helper.ts`). An unconstrained string there is an SSRF
 * sink, so the write boundary accepts only `https` and refuses a host that is
 * an IP literal in a loopback / private / link-local / metadata range, or a URL
 * carrying embedded credentials.
 *
 * This is the structural half of the guard. DNS resolution (a name that
 * RESOLVES into a private range, or is re-pointed after this write) can only be
 * checked at the moment of the fetch — `assertSafeFetchUrl` at the egress call
 * site — which lives outside this file.
 */
export function IsSafeGatewayUrl(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeGatewayUrl',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return false;
          let url: URL;
          try {
            url = new URL(value);
          } catch {
            return false;
          }
          if (url.protocol !== 'https:') return false;
          if (url.username || url.password) return false;
          const host = url.hostname.replace(/^\[|\]$/g, '');
          // An IP literal is decided here; a name is decided at fetch time.
          if (/^[0-9.]+$/.test(host) || host.includes(':')) {
            return !isBlockedAddress(host);
          }
          return host.length > 0;
        },
        defaultMessage(): string {
          return 'must be an https URL without embedded credentials, and must not target a private, loopback, link-local or metadata address';
        },
      },
    });
  };
}

/**
 * Body of `POST finance/payment-gateways/:gatewayId/configure`.
 *
 * Before this DTO existed the body was bound as `Record<string, unknown>`,
 * whose design:paramtype is the built-in `Object`. `ValidationPipe.toValidate()`
 * skips the built-ins, so the global pipe's `whitelist` /
 * `forbidNonWhitelisted` / `transform` never ran on this route and Swagger
 * published no requestBody at all. Two concrete consequences:
 *
 *  - any attacker-chosen key was stored verbatim and, because
 *    `getForTenant()` spreads the legacy blob LAST, it OVERRODE the validated
 *    settings — `collection_url` in particular steered the outbound
 *    request-to-pay POST (bearer token + payer MSISDN) at an arbitrary host;
 *  - an empty body was accepted and the service re-encrypted `{}` over the
 *    stored credentials, while the gateway list still reported
 *    `is_configured: true`.
 *
 * The field list is therefore a CLOSED whitelist of the credential keys the
 * backend actually reads back out of the blob. Adding a provider field means
 * adding it here — that is the point.
 */
export class ConfigurePaymentGatewayDto {
  // ── M-Pesa (Daraja) ──
  @ApiPropertyOptional({ description: 'M-Pesa consumer key' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  consumer_key?: string;

  @ApiPropertyOptional({ description: 'M-Pesa consumer secret' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  consumer_secret?: string;

  @ApiPropertyOptional({ description: 'M-Pesa business short code' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  business_shortcode?: string;

  @ApiPropertyOptional({ description: 'M-Pesa passkey' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  passkey?: string;

  // ── Stripe ──
  @ApiPropertyOptional({ description: 'Stripe publishable key' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  publishable_key?: string;

  @ApiPropertyOptional({ description: 'Stripe secret key' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  secret_key?: string;

  @ApiPropertyOptional({ description: 'Stripe webhook signing secret' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  webhook_secret?: string;

  // ── MTN / Airtel mobile money ──
  @ApiPropertyOptional({ description: 'Mobile-money API key' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  api_key?: string;

  @ApiPropertyOptional({ description: 'Mobile-money subscription key' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  subscription_key?: string;

  @ApiPropertyOptional({
    description: 'Mobile-money request-to-pay collection endpoint (https)',
  })
  @IsOptional()
  @IsSafeGatewayUrl()
  @MaxLength(2048)
  collection_url?: string;

  @ApiPropertyOptional({
    description: 'Gateway settlement currency (ISO 4217 alphabetic code)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{3}$/, {
    message: 'currency must be a 3-letter ISO 4217 code',
  })
  currency?: string;

  // ── Environment flags ──
  @ApiPropertyOptional({ description: 'Use the provider sandbox environment' })
  @IsOptional()
  @IsBoolean()
  is_sandbox?: boolean;

  @ApiPropertyOptional({ description: 'Use the provider test environment' })
  @IsOptional()
  @IsBoolean()
  is_test_mode?: boolean;
}

/**
 * The keys above that are actual credentials/endpoints, as opposed to
 * environment flags. A body carrying only flags is not a configuration.
 */
export const GATEWAY_CREDENTIAL_FIELDS = [
  'consumer_key',
  'consumer_secret',
  'business_shortcode',
  'passkey',
  'publishable_key',
  'secret_key',
  'webhook_secret',
  'api_key',
  'subscription_key',
  'collection_url',
  'currency',
] as const;
