import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  IsString,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

/** Statuses the onboarding invitation writers persist (persistence + acceptance). */
export const INVITATION_LIST_STATUSES = [
  'pending',
  'accepted',
  'cancelled',
  'expired',
  // Feature 96 FR-007: revoked invitations are listable (status chip Revoked).
  'revoked',
] as const;

export class OnboardingListQueryDto {
  @ApiPropertyOptional({
    description: 'Page size (default 25, maximum 100)',
    type: 'integer',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor: nextCursor from the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ListInvitationsQueryDto extends OmitType(OnboardingListQueryDto, [
  'cursor',
] as const) {
  @ApiPropertyOptional({
    maxLength: 220,
    description:
      'Opaque integrity-bound nextCursor for the same endpoint, filters, tenant and school scope',
  })
  @IsOptional()
  @IsString()
  @MaxLength(220)
  cursor?: string;
  @ApiPropertyOptional({
    enum: INVITATION_LIST_STATUSES,
    description: 'Filter by invitation status; unknown values are rejected',
  })
  @IsOptional()
  @IsIn(INVITATION_LIST_STATUSES)
  status?: (typeof INVITATION_LIST_STATUSES)[number];
}
