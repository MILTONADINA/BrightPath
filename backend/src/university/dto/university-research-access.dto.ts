import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  RESEARCH_PURPOSES,
  type ResearchPurpose,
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
