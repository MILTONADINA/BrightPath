import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { OFFER_INTENT_OPERATIONS } from './recruitment-offer-model.helper';
import { OFFER_STATES } from './recruitment-policy.helper';
import { RecruitmentPageQueryDto } from './recruitment-page.dto';

/** Lists the offer versions in scope, newest version first within an application (FR-003). */
export class ListRecruitmentOffersQueryDto extends RecruitmentPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  application_id?: string;

  @ApiPropertyOptional({ enum: OFFER_STATES })
  @IsOptional()
  @IsIn(OFFER_STATES)
  state?: (typeof OFFER_STATES)[number];
}

/** Reconciles a lost response: which offer did this intent act on? */
export class OfferIntentLookupQueryDto {
  @ApiProperty({
    enum: OFFER_INTENT_OPERATIONS,
    description: 'The operation the intent was submitted for.',
  })
  @IsIn(OFFER_INTENT_OPERATIONS)
  operation!: (typeof OFFER_INTENT_OPERATIONS)[number];
}
