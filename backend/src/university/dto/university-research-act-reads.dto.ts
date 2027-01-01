import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  ResearchScreenPageQueryDto,
  SCREEN_PAGE_MAX,
} from './university-research-screen-reads.dto';

/** Feature 77 FR-040: the lists the supervision and examination screens pick from. */
export const RESEARCH_ACT_PROJECTS = ['supervisor', 'examination'] as const;
export const RESEARCH_ACT_PEOPLE = ['supervisor', 'examiner'] as const;
export const RESEARCH_ACT_RECORDS = [
  'appointment',
  'interval',
  'defence',
  'source',
] as const;

export class ResearchActProjectQueryDto extends ResearchScreenPageQueryDto {
  @ApiPropertyOptional({
    enum: RESEARCH_ACT_PROJECTS,
    default: 'examination',
  })
  @IsOptional()
  @IsIn(RESEARCH_ACT_PROJECTS)
  act?: (typeof RESEARCH_ACT_PROJECTS)[number];
}

export class ResearchActPeopleQueryDto extends ResearchScreenPageQueryDto {
  @ApiProperty({ enum: RESEARCH_ACT_PEOPLE })
  @IsIn(RESEARCH_ACT_PEOPLE)
  act!: (typeof RESEARCH_ACT_PEOPLE)[number];
}

export class ResearchActRecordQueryDto extends ResearchScreenPageQueryDto {
  @ApiProperty({ enum: RESEARCH_ACT_RECORDS })
  @IsIn(RESEARCH_ACT_RECORDS)
  kind!: (typeof RESEARCH_ACT_RECORDS)[number];
}

export class ResearchActChoiceView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) label!: string;
}

export class ResearchActProjectChoiceView extends ResearchActChoiceView {
  @ApiProperty({ type: 'integer' }) proposal_version!: number;
}

class ResearchActPageView {
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class ResearchActChoicePageView extends ResearchActPageView {
  @ApiProperty({ type: [ResearchActChoiceView], maxItems: SCREEN_PAGE_MAX })
  items!: ResearchActChoiceView[];
}

export class ResearchActProjectPageView extends ResearchActPageView {
  @ApiProperty({
    type: [ResearchActProjectChoiceView],
    maxItems: SCREEN_PAGE_MAX,
  })
  items!: ResearchActProjectChoiceView[];
}
