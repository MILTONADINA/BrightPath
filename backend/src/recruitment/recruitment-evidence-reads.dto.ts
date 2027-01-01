import { ApiProperty } from '@nestjs/swagger';
import { RecruitmentOfferDeliveryViewDto } from './recruitment-offer-response.dto';

/** What a picker shows: no reasons, reviewer or evidence digest. */
export class RecruitmentDecisionPickDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: ['proceed', 'decline'] })
  outcome!: string;

  @ApiProperty()
  criteria_revision!: number;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}

export class RecruitmentDecisionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [RecruitmentDecisionPickDto] })
  data!: RecruitmentDecisionPickDto[];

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
