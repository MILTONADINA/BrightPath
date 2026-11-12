import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * BPB-RESEARCH-SUPERVISION FR-018 / FR-022 / US-77.2 - read-only supervision
 * views: the capacity gauge for one supervisor on one project, and the
 * relationship-scoped, keyset-paged list of the caller's assigned projects.
 */

export const SUPERVISION_ASSIGNED_PAGE_DEFAULT = 25;
export const SUPERVISION_ASSIGNED_PAGE_MAX = 100;

/** The gauge state. No state ever carries a default capacity (FR-018). */
export const SUPERVISION_CAPACITY_STATES = [
  'RULE_MISSING',
  'CAPACITY_UNDECIDED',
  'WITHIN_CAPACITY',
  'AT_CAPACITY',
] as const;
export type SupervisionCapacityState =
  (typeof SUPERVISION_CAPACITY_STATES)[number];

/** Query for GET /university/research/:id/supervision-capacity. */
export class UniversityResearchSupervisionCapacityQueryDto {
  @ApiPropertyOptional({
    description:
      'Staff id of the supervisor to gauge. Omitted: the caller (own capacity on a project the caller supervises).',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  supervisor_id?: string;
}

/** Query for GET /university/research/supervision/assigned (keyset paged). */
export class UniversityResearchSupervisionAssignedQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: SUPERVISION_ASSIGNED_PAGE_MAX,
    default: SUPERVISION_ASSIGNED_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a literal bound the DTO inventory can read; equals SUPERVISION_ASSIGNED_PAGE_MAX.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'next_cursor from the previous page (a project id)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class UniversityResearchSupervisionRuleViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'NULL: the programme has not decided a capacity',
  })
  capacity!: number | null;

  @ApiProperty({ type: String, format: 'date-time' })
  valid_from!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
}

export class UniversityResearchSupervisionConflictFlagsDto {
  @ApiProperty({
    description:
      'True when the supervisor declared a conflict with this project student. No protected detail is disclosed.',
  })
  declared_with_student!: boolean;
}

export class UniversityResearchSupervisionCapacityViewDto {
  @ApiProperty({ format: 'uuid' })
  project_id!: string;

  @ApiProperty({ format: 'uuid' })
  supervisor_id!: string;

  @ApiProperty({ enum: SUPERVISION_CAPACITY_STATES })
  state!: SupervisionCapacityState;

  @ApiProperty({
    type: UniversityResearchSupervisionRuleViewDto,
    nullable: true,
    description: 'The current effective programme rule; NULL when RULE_MISSING',
  })
  rule!: UniversityResearchSupervisionRuleViewDto | null;

  @ApiProperty({
    minimum: 0,
    description:
      'Active, effective-dated assignments of this supervisor in the school (the count the assignment check uses)',
  })
  active_count!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'capacity - active_count; NULL unless a capacity is decided',
  })
  remaining!: number | null;

  @ApiProperty({ type: UniversityResearchSupervisionConflictFlagsDto })
  conflicts!: UniversityResearchSupervisionConflictFlagsDto;

  @ApiProperty({ type: String, format: 'date-time' })
  as_of!: Date;
}

export class UniversityResearchAssignedProjectViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({ minimum: 1 })
  proposal_version!: number;

  @ApiProperty({ format: 'uuid' })
  programme_id!: string;

  @ApiProperty({ enum: ['supervisor', 'co_supervisor'] })
  relationship_role!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  proposal_date!: Date | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  submission_date!: Date | null;
}

export class UniversityResearchAssignedProjectPageDto {
  @ApiProperty({ type: [UniversityResearchAssignedProjectViewDto] })
  items!: UniversityResearchAssignedProjectViewDto[];

  @ApiProperty({ minimum: 1, maximum: SUPERVISION_ASSIGNED_PAGE_MAX })
  limit!: number;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Pass as cursor for the next page; NULL on the last page',
  })
  next_cursor!: string | null;
}
