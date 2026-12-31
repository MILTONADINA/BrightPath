/** feature 76 FR-014. No DTO carries an actor: it comes from the session. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

const EVENT_TYPE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const NOT_BLANK = /\S/;
const SOURCE_CURSOR = /^[a-z0-9_.]{1,100}~\d{1,10}$/;

export class WithdrawalKeyDto {
  @ApiProperty({ maxLength: 100, pattern: EVENT_TYPE.source })
  @IsString()
  @Length(1, 100)
  @Matches(EVENT_TYPE)
  event_type!: string;
}

export class WithdrawalRequestDto extends WithdrawalKeyDto {
  @ApiProperty()
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class WithdrawalReceiptDto {
  @ApiProperty() state!: string;
}

export class WebhookEventTypeKeyDto extends WithdrawalKeyDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  source_version!: number;
}

export class WebhookEventTypeSourceDto extends WebhookEventTypeKeyDto {
  @ApiProperty({ maxLength: 20 })
  @IsString()
  @Length(1, 20)
  @Matches(NOT_BLANK)
  schema_version!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(NOT_BLANK)
  payload_contract_ref!: string;

  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  @Matches(NOT_BLANK, { each: true })
  allowed_fields!: string[];

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 64, { each: true })
  @Matches(NOT_BLANK, { each: true })
  data_classes!: string[];

  @ApiProperty({ minimum: 1, maximum: 1048576 })
  @IsInt()
  @Min(1)
  @Max(1048576)
  max_payload_bytes!: number;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  valid_until!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(NOT_BLANK)
  provenance_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(NOT_BLANK)
  reason!: string;
}

export class WebhookEventTypeDecisionDto extends WebhookEventTypeKeyDto {
  @ApiProperty({ enum: ['reviewed', 'revoked'] })
  @IsIn(['reviewed', 'revoked'])
  decision!: 'reviewed' | 'revoked';

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Length(1, 200)
  @Matches(NOT_BLANK)
  review_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(NOT_BLANK)
  reason!: string;
}

export class WebhookEventTypeStateDto {
  @ApiProperty() state!: string;
  @ApiProperty() source_ref!: string;
  @ApiProperty() source_version!: number;
}

export class WebhookEventTypeDecisionViewDto {
  @ApiProperty() decision!: string;
  @ApiProperty() decision_version!: number;
}

export class WebhookEventTypeReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() catalogue_key!: string;
  @ApiProperty() publication_version!: number;
  @ApiProperty() target_ref!: string;
}

export class WebhookEventTypeSourceItemDto {
  @ApiProperty() event_type!: string;
  @ApiProperty() source_version!: number;
  @ApiProperty() schema_version!: string;
  @ApiProperty() payload_contract_ref!: string;
  @ApiProperty({ type: [String] }) allowed_fields!: string[];
  @ApiProperty({ type: [String] }) data_classes!: string[];
  @ApiProperty() max_payload_bytes!: number;
  @ApiProperty({ enum: ['draft', 'reviewed', 'revoked', 'published'] })
  state!: string;
  @ApiProperty({ description: 'The signed-in operator drafted it' })
  drafted_by_me!: boolean;
}

export class WebhookEventTypeSourcePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [WebhookEventTypeSourceItemDto] })
  items!: WebhookEventTypeSourceItemDto[];
  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class WebhookEventTypeItemDto {
  @ApiProperty() event_type!: string;
  @ApiProperty() schema_version!: string;
  @ApiProperty() payload_contract_ref!: string;
  @ApiProperty({ type: [String] }) data_classes!: string[];
  @ApiProperty() approved!: boolean;
  @ApiProperty() state!: string;
  @ApiProperty() version!: number;
  @ApiProperty() requested_by_me!: boolean;
  @ApiProperty({ type: String, nullable: true }) withdrawal_reason!:
    string | null;
}

export class WebhookEventTypePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [WebhookEventTypeItemDto] })
  items!: WebhookEventTypeItemDto[];
  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class WebhookEventTypeQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  after?: string;
}

export class WebhookEventTypeSourceQueryDto extends WebhookEventTypeQueryDto {
  /** `event_type~source_version`, as `next_cursor` returned it. */
  @ApiPropertyOptional({ maxLength: 120, pattern: SOURCE_CURSOR.source })
  @IsOptional()
  @Matches(SOURCE_CURSOR)
  declare after?: string;
}
