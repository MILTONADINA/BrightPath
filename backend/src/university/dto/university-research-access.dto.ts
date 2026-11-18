import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  RESEARCH_PURPOSES,
  RESEARCH_RELATIONSHIP_KINDS,
  type ResearchPurpose,
  type ResearchRelationshipKind,
} from '../research-access.helper';

/** Query for GET /university/research/:id - the purpose the read is made for. */
export class ResearchAccessQueryDto {
  @ApiProperty({
    description: 'Purpose of the read; each purpose needs its own relationship',
    enum: RESEARCH_PURPOSES,
  })
  @IsIn(RESEARCH_PURPOSES as readonly string[])
  purpose!: ResearchPurpose;
}

/** Response for GET /university/research/:id (FR-022). */
export class ResearchAccessResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  proposal_version!: number;

  @ApiProperty({ enum: RESEARCH_PURPOSES })
  purpose!: ResearchPurpose;

  @ApiProperty({
    description: 'The live relationship that granted the read',
    enum: RESEARCH_RELATIONSHIP_KINDS,
  })
  relationship!: ResearchRelationshipKind;
}
