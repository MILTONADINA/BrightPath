import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EMPLOYMENT_CASE_ROLES } from '../employment-case-role.rules';

const CASE_STATES = [
  'received',
  'routed',
  'investigation_opened',
  'decision_recorded',
  'appeal_opened',
] as const;

/** Keyset page query for case reads: default 25, at most 100. */
export class EmploymentCaseWorkspacePageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from meta.nextCursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;
}

class EmploymentCaseWorkspaceNoticesDto {
  @ApiProperty() confidentiality!: string;
  @ApiProperty() retaliation!: string;
}

class EmploymentCaseWorkspaceInvestigationDto {
  @ApiProperty() id!: string;
  @ApiProperty() subject_staff_id!: string;
  @ApiProperty() investigator_staff_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) opened_at!: Date;
}

class EmploymentCaseWorkspaceFindingDto {
  @ApiProperty() id!: string;
  @ApiProperty() outcome!: string;
  @ApiProperty() evidence_version_ref!: string;
  @ApiProperty() notice_ref!: string;
  @ApiProperty({ nullable: true, type: String }) supersedes_finding_id!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

class EmploymentCaseWorkspaceDecisionDto {
  @ApiProperty() id!: string;
  @ApiProperty() decision_kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_at!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/**
 * The case workspace, filtered by the caller's current case role. A section the role
 * may not see is null (not an empty list), so the client renders a denied state.
 */
export class EmploymentCaseWorkspaceDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: CASE_STATES }) state!: string;
  @ApiProperty() category!: string;
  @ApiProperty({ type: String, format: 'date' }) received_on!: Date;
  @ApiProperty({ enum: EMPLOYMENT_CASE_ROLES }) my_role!: string;
  @ApiProperty({ type: EmploymentCaseWorkspaceNoticesDto })
  notices!: EmploymentCaseWorkspaceNoticesDto;
  @ApiProperty({ nullable: true, type: String }) allegation_ref!: string | null;
  @ApiProperty({ nullable: true, type: String }) complainant_staff_id!:
    string | null;
  @ApiProperty({
    nullable: true,
    type: EmploymentCaseWorkspaceInvestigationDto,
  })
  investigation!: EmploymentCaseWorkspaceInvestigationDto | null;
  @ApiProperty({ nullable: true, type: [EmploymentCaseWorkspaceFindingDto] })
  findings!: EmploymentCaseWorkspaceFindingDto[] | null;
  @ApiProperty({ nullable: true, type: [EmploymentCaseWorkspaceDecisionDto] })
  decisions!: EmploymentCaseWorkspaceDecisionDto[] | null;
}

/** One evidence item on the caller's access list: references only, never a body. */
export class EmploymentCaseEvidenceItemDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['evidence', 'employee_response', 'accommodation'] })
  item_kind!: string;
  @ApiProperty() evidence_version_ref!: string;
  @ApiProperty() provenance_ref!: string;
  @ApiProperty() disclosable_to_subject!: boolean;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Null in the subject projection',
  })
  recorded_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

class EmploymentCaseWorkspacePageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class EmploymentCaseEvidencePageDto {
  @ApiProperty({ type: [EmploymentCaseEvidenceItemDto] })
  data!: EmploymentCaseEvidenceItemDto[];
  @ApiProperty({ type: EmploymentCaseWorkspacePageMetaDto })
  meta!: EmploymentCaseWorkspacePageMetaDto;
}

/** The complainant's projection: status only, no allegation or party data. */
export class EmploymentCaseStatusDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: CASE_STATES }) state!: string;
  @ApiProperty({ type: String, format: 'date' }) received_on!: Date;
}

export class EmploymentCaseStatusPageDto {
  @ApiProperty({ type: [EmploymentCaseStatusDto] })
  data!: EmploymentCaseStatusDto[];
  @ApiProperty({ type: EmploymentCaseWorkspacePageMetaDto })
  meta!: EmploymentCaseWorkspacePageMetaDto;
}
