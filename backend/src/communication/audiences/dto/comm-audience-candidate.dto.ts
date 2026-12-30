import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import { CommKeysetQueryDto } from '../comm-keyset';
import {
  COMM_AUDIENCE_PURPOSES,
  type CommAudiencePurpose,
} from './comm-audience.dto';

export class CommAudienceCandidateQueryDto extends CommKeysetQueryDto {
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
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}
