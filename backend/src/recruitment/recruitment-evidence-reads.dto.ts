import { ApiProperty } from '@nestjs/swagger';
import { RecruitmentDecisionViewDto } from './recruitment-application-response.dto';
import { RecruitmentOfferDeliveryViewDto } from './recruitment-offer-response.dto';

export class RecruitmentDecisionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentDecisionViewDto] })
  data!: RecruitmentDecisionViewDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}

export class RecruitmentAcceptanceEvidencePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentOfferDeliveryViewDto] })
  data!: RecruitmentOfferDeliveryViewDto[];

  @ApiProperty()
  has_more!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
