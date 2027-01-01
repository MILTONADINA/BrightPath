import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  LocalePolicyIntentDto,
  LocalePolicyPageMetaDto,
} from './locale-policy-common.dto';
import { LocalePolicyRecordPageQueryDto } from './locale-policy-lifecycle-common.dto';

/**
 * J128. Ground, authority and expiry are data a person enters from the competent
 * authority's instruction; the product supplies none of them.
 */
export class LocalePolicyDraftLegalHoldDto extends LocalePolicyIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The person whose data is held' })
  @IsUUID('4')
  subject_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  ground!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  authority!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Only when the authority states one; otherwise until lifted',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  expires_at?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The hold on the same person that this one corrects',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_hold_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class LocalePolicyLiftLegalHoldDto extends LocalePolicyIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Reference of the evidence relied on to lift the hold',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  evidence_ref!: string;
}

export class LocalePolicyLegalHoldPageQueryDto extends LocalePolicyRecordPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;
}

export class LocalePolicyLegalHoldDraftDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_ref!: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'List only: the name on the school record',
  })
  subject_name?: string | null;
  @ApiProperty() ground!: string;
  @ApiProperty() authority!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_hold_id!: string | null;

  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LocalePolicyLegalHoldDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_ref!: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'List only: the name on the school record',
  })
  subject_name?: string | null;
  @ApiProperty() ground!: string;
  @ApiProperty() authority!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  released_at!: string | null;

  @ApiProperty({ format: 'uuid' }) placed_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty() in_force!: boolean;
}

export class LocalePolicyLegalHoldDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyLegalHoldDraftDto] })
  data!: LocalePolicyLegalHoldDraftDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}

export class LocalePolicyLegalHoldPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [LocalePolicyLegalHoldDto] })
  data!: LocalePolicyLegalHoldDto[];

  @ApiProperty({ type: LocalePolicyPageMetaDto })
  meta!: LocalePolicyPageMetaDto;
}
