import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

/**
 * Feature 40 FR-008: shared DTO fragments for confirmation binding. An
 * operation's own mutation DTO extends `UxConfirmedEffectDto`; its preview
 * endpoint returns `UxEffectPreviewDto`. No route is added by this feature
 * (API Requirements: "No new business endpoint").
 */
export class UxConfirmedEffectDto {
  @ApiProperty({
    description:
      'effect_digest returned by the operation preview; recomputed from current server state at commit. A mismatch answers 409 UX.CONFIRMATION.STALE with no effect.',
    pattern: '^[a-f0-9]{64}$',
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  confirmed_effect_digest!: string;
}

export class UxEffectPreviewDto {
  @ApiProperty({
    description: 'SHA-256 over the canonical subject JSON',
    pattern: '^[a-f0-9]{64}$',
  })
  effect_digest!: string;

  @ApiProperty({ description: 'Exact subject id' })
  subject_id!: string;

  @ApiPropertyOptional({
    description: 'Amount in integer minor units',
    nullable: true,
    type: String,
  })
  amount_minor!: string | null;

  @ApiPropertyOptional({
    description: 'ISO 4217 currency of amount_minor',
    nullable: true,
    type: String,
  })
  currency!: string | null;

  @ApiProperty({ description: 'Effect kind, e.g. PAYMENT.RECORD' })
  effect_kind!: string;

  @ApiProperty({ description: 'Resource version shown to the user' })
  resource_version!: string;
}
