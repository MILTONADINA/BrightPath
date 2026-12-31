import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const REVIEW_REASONS = [
  'age_dispute',
  'custody_dispute',
  'account_restriction',
  'withdrawal',
] as const;

export class ReviewQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() after?: string;
}

export class GuardianReviewDto {
  @ApiProperty() @IsUUID() relationship_id!: string;
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() proposal_id?: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) expected_version!: number;
  @ApiProperty({ enum: REVIEW_REASONS })
  @IsIn(REVIEW_REASONS)
  reason!: (typeof REVIEW_REASONS)[number];
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(240) evidence!: string;
}

export class GuardianReviewItemDto {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsInt() version!: number;
  @ApiProperty() @IsString() learner!: string;
  @ApiProperty() @IsString() guardian!: string;
  @ApiProperty() @IsString() state!: string;
  @ApiProperty() @IsBoolean() can_confirm!: boolean;
  @ApiPropertyOptional() @IsOptional() @IsUUID() proposal_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() evidence?: string;
}

export class GuardianReviewPageDto {
  @ApiProperty({ type: [GuardianReviewItemDto] })
  @Type(() => GuardianReviewItemDto)
  @ValidateNested({ each: true })
  items!: GuardianReviewItemDto[];
  @ApiPropertyOptional() @IsOptional() @IsUUID() next?: string;
}

export class GuardianReviewResultDto {
  @ApiProperty() @IsString() outcome!: string;
}
