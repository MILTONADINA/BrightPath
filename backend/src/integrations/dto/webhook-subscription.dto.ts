import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Event type names follow the control-plane catalogue key shape. */
const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
/** Design ceiling (NFR: 50 subscriptions per tenant) applied per list too. */
const MAX_EVENTS = 50;

/** School (ADR-006 leaf) the webhook belongs to; tenant comes from the JWT. */
export class WebhookScopeQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School (organization) id' })
  @IsUUID()
  organization_id!: string;
}

/** POST /integrations/webhooks (FR-002, FR-003). */
export class WebhookCreateSubscriptionDto extends WebhookScopeQueryDto {
  @ApiProperty({
    example: 'https://hooks.example.org/brightpath',
    maxLength: 2048,
  })
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  url!: string;

  @ApiProperty({ type: [String], minItems: 1, maxItems: MAX_EVENTS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EVENTS)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @Matches(EVENT_TYPE_PATTERN, { each: true })
  events!: string[];

  @ApiProperty({ format: 'uuid', description: 'Durable idempotency intent' })
  @IsUUID()
  intent_id!: string;
}

/** POST verify / rotate-secret: scope plus the durable intent. */
export class WebhookIntentDto extends WebhookScopeQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** PATCH /integrations/webhooks/:id (enable, disable, change events). */
export class WebhookUpdateSubscriptionDto extends WebhookIntentDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Compare-and-set version',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: [String], minItems: 1, maxItems: MAX_EVENTS })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EVENTS)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @Matches(EVENT_TYPE_PATTERN, { each: true })
  events?: string[];
}

/** Keyset page (default 25, at most 100) of a school's webhooks (FR-013). */
export class WebhookListQueryDto extends WebhookScopeQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/** Redacted subscription view: host only, never the secret or full URL. */
export class WebhookSubscriptionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ description: 'Destination host only' })
  destination_host!: string;
  @ApiProperty({ type: [String] }) events!: string[];
  @ApiPropertyOptional({ type: [String] }) withdrawn_events?: string[];
  @ApiProperty({
    enum: ['PENDING_VERIFICATION', 'ACTIVE', 'DISABLED', 'REVOKED'],
  })
  status!: string;
  @ApiProperty() version!: number;
  @ApiPropertyOptional({ type: String, nullable: true }) verified_at!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) key_created_at!:
    string | null;
}

/** One-time reveal returned only by create and rotate (FR-003). */
export class WebhookSecretRevealDto {
  @ApiProperty({ type: WebhookSubscriptionViewDto })
  subscription!: WebhookSubscriptionViewDto;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Shown once; null on an idempotent replay of the same intent',
  })
  secret!: string | null;
  @ApiProperty({ format: 'uuid' }) key_id!: string;
}
