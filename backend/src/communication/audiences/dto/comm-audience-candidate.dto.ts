import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { OffsetPaginationQueryDto } from '../../../common/dto/pagination.dto';
import {
  COMM_AUDIENCE_PURPOSES,
  type CommAudiencePurpose,
} from './comm-audience.dto';

export class CommAudienceCandidateQueryDto extends OffsetPaginationQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: COMM_AUDIENCE_PURPOSES })
  @IsIn(COMM_AUDIENCE_PURPOSES)
  purpose!: CommAudiencePurpose;
}

export class CommAudienceCandidateDto {
  @ApiProperty() relationship_id!: string;
  @ApiProperty() guardian_name!: string;
  @ApiProperty() learner_name!: string;
}

export class CommAudienceCandidatePageDto {
  @ApiProperty({ type: [CommAudienceCandidateDto] })
  items!: CommAudienceCandidateDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}
