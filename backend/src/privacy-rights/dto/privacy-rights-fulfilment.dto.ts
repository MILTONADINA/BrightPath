import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { RIGHTS_STORES, RightsStore } from '../rights-case-policy.helper';

export class PrivacyWorkItemParamsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @ApiProperty({ enum: RIGHTS_STORES })
  @IsIn(RIGHTS_STORES)
  store!: RightsStore;
}

export class PrivacyRecordWorkItemAttemptDto {
  @ApiProperty({
    maxLength: 100,
    description: 'Stable attempt id; replaying it changes nothing',
  })
  @IsString()
  @Length(1, 100)
  attempt_id!: string;

  @ApiProperty({ enum: ['DONE', 'FAILED'] })
  @IsIn(['DONE', 'FAILED'])
  outcome!: 'DONE' | 'FAILED';
}

export class PrivacyCloseRightsCaseDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({
    maxLength: 4000,
    description: 'Plain-language notice sent through the school',
  })
  @IsString()
  @Length(1, 4000)
  notice!: string;

  @ApiProperty({
    maxLength: 1000,
    description: 'How the requester appeals the outcome',
  })
  @IsString()
  @Length(1, 1000)
  appeal_path!: string;
}

export const PRIVACY_FACT_DOMAINS = [
  'MONEY',
  'ACADEMIC',
  'IDENTITY',
  'CONTACT',
  'ENROLMENT',
  'OTHER',
] as const;

export class PrivacyCorrectionPropagationDto {
  @ApiProperty({ maxLength: 100, description: 'Provider, cache or copy name' })
  @IsString()
  @Length(1, 100)
  target!: string;

  @ApiProperty({ enum: ['PENDING', 'DONE', 'FAILED'] })
  @IsIn(['PENDING', 'DONE', 'FAILED'])
  state!: 'PENDING' | 'DONE' | 'FAILED';
}

export class PrivacyAppendCorrectionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: PRIVACY_FACT_DOMAINS })
  @IsIn(PRIVACY_FACT_DOMAINS)
  fact_domain!: (typeof PRIVACY_FACT_DOMAINS)[number];

  @ApiProperty({
    maxLength: 200,
    description: 'The superseded fact; it stays unchanged',
  })
  @IsString()
  @Length(1, 200)
  superseded_fact_ref!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'The new correcting fact written by its own domain transition',
  })
  @IsString()
  @Length(1, 200)
  new_fact_ref!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;

  @ApiPropertyOptional({ type: [PrivacyCorrectionPropagationDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PrivacyCorrectionPropagationDto)
  propagation?: PrivacyCorrectionPropagationDto[];
}
