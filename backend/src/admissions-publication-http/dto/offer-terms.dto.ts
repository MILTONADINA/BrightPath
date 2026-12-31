import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  PublicationApprovalDto,
  RecordIntentDto,
} from './publication-approval.dto';

export class OfferTermsValuesDto {
  @ApiProperty({ maxLength: 60 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  terms_version!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  deadline_policy_ref!: string;
}

export class RecordOfferTermsDto extends IntersectionType(
  OfferTermsValuesDto,
  RecordIntentDto,
) {}

export class PublishOfferTermsDto extends IntersectionType(
  OfferTermsValuesDto,
  PublicationApprovalDto,
) {}
