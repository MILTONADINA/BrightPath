import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional } from 'class-validator';

/**
 * Generic, provider-agnostic payment-gateway config used by the portal
 * Integrations page (one card per country payment gateway: paystack,
 * flutterwave, mpesa, stripe, …). The `config` blob holds the provider's
 * arbitrary credential fields (api_key, api_secret, …); those secrets are
 * encrypted at rest and write-only — the GET view never returns them. An
 * omitted/blank secret PRESERVES the stored value on save (preserve-on-empty),
 * so toggling enablement never wipes credentials. tenant_id is NEVER accepted
 * from the client — it is derived from the caller's JWT server-side.
 */
export class GatewayConfigDto {
  @ApiPropertyOptional({
    description:
      'Provider-specific credential/config fields (encrypted at rest)',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @ApiProperty({ description: 'Whether the gateway should be active' })
  @IsBoolean()
  is_enabled!: boolean;

  @ApiPropertyOptional({
    description: 'Use the gateway sandbox/test environment',
  })
  @IsOptional()
  @IsBoolean()
  is_sandbox?: boolean;
}
