import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CHANNEL = /^[a-z][a-z0-9_]{0,39}$/;
const NOT_BLANK = /\S/;

/** Common to every delivery write: the school, the intent and why. */
class DeliveryDecisionBodyDto {
  @ApiProperty({ format: 'uuid', description: 'School within caller scope' })
  @IsUUID()
  school_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; an exact replay returns the same record',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(2000)
  evidence!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(2000)
  provenance!: string;
}

export class PrepareDeliveryPolicyDraftDto extends DeliveryDecisionBodyDto {
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @Matches(CHANNEL, { each: true })
  channels!: string[];

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(NOT_BLANK, { each: true })
  @MaxLength(50, { each: true })
  recipient_relationships!: string[];

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string | null;
}

export class PublishDeliveryPolicyDto extends DeliveryDecisionBodyDto {
  @ApiProperty({ format: 'uuid', description: 'Stored draft to publish' })
  @IsUUID()
  draft_id!: string;

  @ApiProperty({ minimum: 0, description: 'Version this one follows' })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  base_version!: number;
}

export class RecordDeliveryObservationDto extends DeliveryDecisionBodyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  issue_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recipient_guardian_id!: string;

  @ApiProperty()
  @Matches(CHANNEL)
  channel!: string;

  @ApiProperty({ enum: ['PENDING', 'FAILED'] })
  @IsIn(['PENDING', 'FAILED'])
  state!: 'PENDING' | 'FAILED';

  @ApiPropertyOptional({ nullable: true, description: 'Required when FAILED' })
  @IsOptional()
  @Matches(/^[A-Z0-9_.]{1,80}$/)
  failure_code?: string | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string | null;
}

export class DeliveryPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  school_id!: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page: number = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  page_size: number = 20;
}

export class DeliveryObservationQueryDto extends DeliveryPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  issue_id!: string;
}

export class DeliveryPolicyDraftDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty({ type: [String] }) channels!: string[];
  @ApiProperty({ type: [String] }) recipient_relationships!: string[];
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: string | null;
  @ApiProperty({ format: 'uuid' }) prepared_by!: string;
}

export class DeliveryPolicyVersionDto extends DeliveryPolicyDraftDto {
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
}

export class DeliveryObservationDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) issue_id!: string;
  @ApiProperty() channel!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ nullable: true, type: String }) failure_code!: string | null;
  @ApiProperty({ format: 'date-time' }) recorded_at!: string;
}

export class DeliveryPolicyDraftPageDto {
  @ApiProperty({ type: [DeliveryPolicyDraftDto] })
  items!: DeliveryPolicyDraftDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() page_size!: number;
}

export class DeliveryPolicyVersionPageDto {
  @ApiProperty({ type: [DeliveryPolicyVersionDto] })
  items!: DeliveryPolicyVersionDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() page_size!: number;
}

export class DeliveryObservationPageDto {
  @ApiProperty({ type: [DeliveryObservationDto] })
  items!: DeliveryObservationDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() page_size!: number;
}
