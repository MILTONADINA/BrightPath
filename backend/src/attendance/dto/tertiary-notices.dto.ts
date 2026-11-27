import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { TERTIARY_NOTICE_CHANNELS } from '../../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryPageMetaDto } from './tertiary-attendance-decisions.dto';

export const TERTIARY_NOTICE_AUDIENCES = ['LEARNER', 'GUARDIAN'] as const;

export class TertiaryIssueNoticeDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learner_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() cohort_id!: string;

  @ApiProperty({ description: 'Projection version the notice is issued from' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  projection_version!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved NOTICE policy version',
  })
  @IsUUID()
  policy_rule_id!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Wording key from the approved policy',
  })
  @Matches(/^[a-z][a-z0-9_.-]{1,119}$/)
  wording_key!: string;

  @ApiProperty({ maxLength: 35, example: 'en' })
  @Matches(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
  @MaxLength(35)
  locale!: string;

  @ApiProperty({ enum: TERTIARY_NOTICE_AUDIENCES, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsIn(TERTIARY_NOTICE_AUDIENCES as unknown as string[], { each: true })
  audiences!: (typeof TERTIARY_NOTICE_AUDIENCES)[number][];

  @ApiProperty({ enum: TERTIARY_NOTICE_CHANNELS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsIn(TERTIARY_NOTICE_CHANNELS as unknown as string[], { each: true })
  channels!: (typeof TERTIARY_NOTICE_CHANNELS)[number][];

  @ApiProperty({
    description: 'True when the wording carries an attendance percentage',
  })
  @IsBoolean()
  carries_sensitive_percentage!: boolean;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Notice this one corrects (attributable correction)',
  })
  @IsOptional()
  @IsUUID()
  corrects_id?: string;
}

export class TertiaryWithdrawNoticeDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class TertiaryNoticeDeliveryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: TERTIARY_NOTICE_CHANNELS }) channel!: string;
  @ApiProperty({ enum: TERTIARY_NOTICE_AUDIENCES }) audience!: string;
  @ApiProperty({ enum: ['PENDING', 'DELIVERED', 'DENIED', 'WITHDRAWN'] })
  state!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Denial reason code; never a message body',
  })
  denial_code!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  attempted_at!: string | null;
}

export class TertiaryNoticeViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty() wording_key!: string;
  @ApiProperty() locale!: string;
  @ApiProperty({ enum: ['ISSUED', 'WITHDRAWN', 'CORRECTED'] }) state!: string;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) corrects_id!:
    string | null;
  @ApiProperty({ type: [TertiaryNoticeDeliveryDto] })
  deliveries!: TertiaryNoticeDeliveryDto[];
  @ApiProperty({ description: 'A notice is never an academic decision' })
  is_academic_decision!: false;
}

export class TertiaryNoticeDeliveryPageDto {
  @ApiProperty({ type: [TertiaryNoticeDeliveryDto] })
  data!: TertiaryNoticeDeliveryDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
}
