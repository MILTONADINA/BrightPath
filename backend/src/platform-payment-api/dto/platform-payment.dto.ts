import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';
import { PlatformHeldFactsDto } from './platform-payment-exit.dto';

export const PLATFORM_PAYMENT_STATUSES = [
  'not_started',
  'pending',
  'paid',
  'failed',
  'indeterminate',
  'quarantined',
] as const;
const PROVIDERS = ['mpesa', 'stripe'] as const;
const CURRENCIES = ['USD', 'KES'] as const;
const SETTLEMENTS = ['settled', 'refund_required', 'unsettled'] as const;

const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.toLowerCase() : value;

export class PlatformPaymentParamDto {
  /** Lower-cased: the journal compares ids in their canonical form. */
  @ApiProperty({ format: 'uuid' })
  @Transform(lower)
  @IsUUID()
  paymentId!: string;
}

/** The school, amount, currency and provider are never request fields. */
export class StartPlatformPaymentDto {
  @ApiProperty({ format: 'uuid', description: 'One intent, one effect' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    description: 'Required when the quote is paid by M-Pesa',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^\+?[0-9 ]{9,20}$/)
  phone_number?: string;
}

export class PlatformPaymentStatusDto {
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ enum: PLATFORM_PAYMENT_STATUSES })
  status!: (typeof PLATFORM_PAYMENT_STATUSES)[number];
  @ApiProperty({ enum: PROVIDERS }) provider!: (typeof PROVIDERS)[number];
  @ApiProperty({ enum: CURRENCIES }) currency!: (typeof CURRENCIES)[number];
  @ApiProperty({
    type: String,
    description: 'Exact minor units as a decimal string',
  })
  amount_minor!: string;
  @ApiProperty({ enum: SETTLEMENTS, nullable: true })
  settlement!: (typeof SETTLEMENTS)[number] | null;
  @ApiProperty() reconciliation_required!: boolean;
  @ApiProperty() operator_action_required!: boolean;
  @ApiProperty({ description: 'False where no provider account is set up' })
  available!: boolean;
}

export class PlatformCardCheckoutDto {
  @ApiProperty() payment_intent_id!: string;
  @ApiProperty({ description: 'Transient; never stored or cached' })
  client_secret!: string;
  @ApiProperty() publishable_key!: string;
}

export class PlatformCallbackAckDto {
  @ApiProperty() received!: boolean;
}

export class MpesaPlatformCallbackQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(512)
  s?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(256)
  correlation?: string;

  // The collection helper appends these to the callback URL, so the provider
  // sends them back. Nothing reads them: scope comes from the stored dispatch.
  @ApiPropertyOptional({ description: 'Echoed, never read' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  reservation?: string;

  @ApiPropertyOptional({ description: 'Echoed, never read' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  reservation_id?: string;

  @ApiPropertyOptional({ description: 'Echoed, never read' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  reservation_tenant?: string;

  @ApiPropertyOptional({ description: 'Echoed, never read' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  reservation_invoice?: string;
}

export class PlatformPaymentReviewQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: LIST_CURSOR_QUERY_DESCRIPTION })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;
}

export class PlatformPaymentReviewItemDto {
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty({ enum: PROVIDERS }) provider!: (typeof PROVIDERS)[number];
  @ApiProperty({ enum: CURRENCIES }) currency!: (typeof CURRENCIES)[number];
  @ApiProperty({ type: String }) amount_minor!: string;
  @ApiProperty({ enum: PLATFORM_PAYMENT_STATUSES })
  status!: (typeof PLATFORM_PAYMENT_STATUSES)[number];
  @ApiProperty() reconciliation_required!: boolean;
  @ApiProperty() reference_unconfirmed!: boolean;
  @ApiProperty() operator_action_required!: boolean;
  @ApiProperty({ type: String, nullable: true })
  released_reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  claimed_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  dispatched_at!: string | null;
  @ApiProperty({ type: PlatformHeldFactsDto }) held!: PlatformHeldFactsDto;
}

export class PlatformPaymentReviewPageDto {
  @ApiProperty({ type: [PlatformPaymentReviewItemDto], maxItems: 100 })
  items!: PlatformPaymentReviewItemDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}
