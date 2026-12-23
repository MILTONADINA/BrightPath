import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  PublicationApprovalDto,
  RecordIntentDto,
} from './publication-approval.dto';

export class ExpiryPolicyValuesDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  deadline_policy_ref!: string;
}

export class RecordExpiryPolicyDto extends IntersectionType(
  ExpiryPolicyValuesDto,
  RecordIntentDto,
) {}

export class PublishExpiryPolicyDto extends IntersectionType(
  ExpiryPolicyValuesDto,
  PublicationApprovalDto,
) {}
