import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/** What a person may read about their own nomination (feature-30 FR-091). */
export class OwnApproverNominationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  family!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ type: String, nullable: true })
  school_name!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
}

export class OwnApproverNominationListDto {
  @ApiProperty({ type: () => [OwnApproverNominationDto] })
  @Type(() => OwnApproverNominationDto)
  items!: OwnApproverNominationDto[];
}
