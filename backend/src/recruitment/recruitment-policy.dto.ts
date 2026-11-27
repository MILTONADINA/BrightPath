import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { APPLICATION_FIELD_ALLOWLIST } from './recruitment-policy.helper';

/**
 * Draft a school recruitment policy version (FR-007, FR-008). There is no
 * default: every value is the school's. The declared minimum application fields
 * must come from the application field allowlist, so a policy can never require
 * a protected or proxy field (FR-011).
 */
export class CreateRecruitmentPolicyDraftDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same draft.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The leaf school.' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 255,
    description:
      'Reference to the approved job, employment and outreach policy.',
  })
  @IsString()
  @Length(1, 255)
  policy_reference!: string;

  @ApiProperty({
    type: [String],
    enum: APPLICATION_FIELD_ALLOWLIST,
    maxItems: 20,
    description:
      'The minimum application fields this school requires; empty until the school decides (publication refuses an empty list).',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsIn(APPLICATION_FIELD_ALLOWLIST, { each: true })
  required_application_fields!: string[];
}

export class PublishRecruitmentPolicyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same publication.',
  })
  @IsUUID()
  intent_id!: string;
}

export class ListRecruitmentPoliciesQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maxLength: 2048,
    description: 'Opaque keyset cursor returned as meta.nextCursor.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}
