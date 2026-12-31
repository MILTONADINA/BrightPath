/** feature 76 FR-014. No DTO carries an actor: it comes from the session. */
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const EVENT_TYPE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const NOT_BLANK = /\S/;

export class WebhookEventTypeKeyDto {
  @ApiProperty({ maxLength: 100, pattern: EVENT_TYPE.source })
  @IsString()
  @Length(1, 100)
  @Matches(EVENT_TYPE)
  event_type!: string;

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
  @ApiProperty({ type: [WebhookEventTypeSourceItemDto] })
  items!: WebhookEventTypeSourceItemDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}

export class WebhookEventTypeItemDto {
  @ApiProperty() event_type!: string;
  @ApiProperty() schema_version!: string;
  @ApiProperty() payload_contract_ref!: string;
  @ApiProperty({ type: [String] }) data_classes!: string[];
  @ApiProperty() approved!: boolean;
}

export class WebhookEventTypePageDto {
  @ApiProperty({ type: [WebhookEventTypeItemDto] })
  items!: WebhookEventTypeItemDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}
