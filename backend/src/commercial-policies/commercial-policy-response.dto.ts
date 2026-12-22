import { ApiProperty } from '@nestjs/swagger';

export class CommercialPolicyDraftResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['cancellation', 'subscription'] })
  family!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  tenant_id!: string | null;

  @ApiProperty({ type: 'object', additionalProperties: true })
  terms!: Record<string, unknown>;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_from!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  valid_to!: string | null;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  drafted_by!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class CommercialPolicyListedDraftDto extends CommercialPolicyDraftResponseDto {
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  published_at!: string | null;
}

export class CommercialPolicyPageMetaDto {
  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;
}

export class CommercialPolicyDraftPageDto {
  @ApiProperty({ type: () => [CommercialPolicyListedDraftDto] })
  data!: CommercialPolicyListedDraftDto[];

  @ApiProperty({ type: () => CommercialPolicyPageMetaDto })
  meta!: CommercialPolicyPageMetaDto;
}

export class CommercialPolicyPublicationResponseDto {
  @ApiProperty({ format: 'uuid' })
  draft_id!: string;

  @ApiProperty({ format: 'uuid' })
  policy_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ format: 'date-time' })
  in_force_from!: string;

  @ApiProperty({ format: 'uuid' })
  published_by!: string;
}
