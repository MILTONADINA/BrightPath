import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  RESEARCH_ACTION_REQUIREMENTS,
  RESEARCH_AUTHORITY_KINDS,
  RESEARCH_FAMILY_CANDIDATES,
  type ResearchAction,
  type ResearchAuthorityKind,
} from '../research-authority.helper';

const ACTIONS = Object.keys(RESEARCH_ACTION_REQUIREMENTS);
const FAMILIES = Object.keys(RESEARCH_FAMILY_CANDIDATES);

/** Query for GET /university/research/:id/authority-status (FR-002). */
export class ResearchAuthorityStatusQueryDto {
  @ApiProperty({
    required: false,
    enum: ACTIONS,
    description: 'Limit the verdict to one dependent action',
  })
  @IsOptional()
  @IsIn(ACTIONS)
  action?: ResearchAction;
}

/** One dependent action's verdict (FR-002). */
export class ResearchAuthorityActionDto {
  @ApiProperty({ enum: ACTIONS })
  action!: ResearchAction;

  @ApiProperty()
  allowed!: boolean;

  @ApiProperty({
    enum: RESEARCH_AUTHORITY_KINDS,
    isArray: true,
    description: 'Every separate decision still missing',
  })
  missing!: ResearchAuthorityKind[];

  @ApiProperty({
    enum: RESEARCH_AUTHORITY_KINDS,
    nullable: true,
    description: 'The decision the pending state waits for',
  })
  pending_decision!: ResearchAuthorityKind | null;
}

/** A research family and whether the school profile activated it (FR-001). */
export class ResearchAuthorityFamilyDto {
  @ApiProperty({ enum: FAMILIES })
  family!: string;

  @ApiProperty({ example: 'candidate' })
  status!: string;

  @ApiProperty({ description: 'True only by an explicit profile activation' })
  active!: boolean;
}

/** Response for GET /university/research/:id/authority-status. */
export class ResearchAuthorityStatusDto {
  @ApiProperty({ format: 'uuid' })
  project_id!: string;

  @ApiProperty()
  proposal_version!: number;

  @ApiProperty({ type: [ResearchAuthorityActionDto] })
  actions!: ResearchAuthorityActionDto[];

  @ApiProperty({ type: [ResearchAuthorityFamilyDto] })
  families!: ResearchAuthorityFamilyDto[];
}
