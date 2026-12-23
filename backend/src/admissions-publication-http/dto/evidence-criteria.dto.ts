import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  PublicationApprovalDto,
  RecordIntentDto,
} from './publication-approval.dto';

export class EvidenceCriteriaValuesDto {
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(80, { each: true })
  allowed_evidence_purposes!: string[];

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  deadline_policy_ref!: string;
}

export class RecordEvidenceCriteriaDto extends IntersectionType(
  EvidenceCriteriaValuesDto,
  RecordIntentDto,
) {}

export class PublishEvidenceCriteriaDto extends IntersectionType(
  EvidenceCriteriaValuesDto,
  PublicationApprovalDto,
) {}
