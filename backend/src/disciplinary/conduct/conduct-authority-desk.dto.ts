import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CONDUCT_PARTITIONS } from './conduct-disclosure.policy';
import { ASSIGNABLE_CONDUCT_CAPABILITIES } from './conduct-authority.dto';

/** One school, an optional staff name search and the two record cursors. */
export class ConductAuthorityDeskQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  purpose_cursor?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assignment_cursor?: string;
}

export class ConductDeskAuthorityDto {
  @ApiProperty()
  family!: string;

  @ApiProperty({ format: 'uuid' })
  grant_id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;
}

export class ConductDeskPersonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  display_name!: string | null;
}

export class ConductDeskPurposeGrantDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  principal_id!: string;

  @ApiProperty({ type: String, nullable: true })
  principal_name!: string | null;

  @ApiProperty({ enum: CONDUCT_PARTITIONS })
  partition!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: Date | null;

  @ApiProperty()
  withdrawn!: boolean;

  @ApiProperty({ description: 'A later grant already renews this one' })
  renewed!: boolean;
}

export class ConductDeskAssignmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  principal_id!: string;

  @ApiProperty({ type: String, nullable: true })
  principal_name!: string | null;

  @ApiProperty({ enum: ASSIGNABLE_CONDUCT_CAPABILITIES })
  capability!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty()
  revoked!: boolean;
}

/** Only what a named approver's next step needs (feature 60 FR-023). */
export class ConductAuthorityDeskDto {
  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  policy_version_id!: string | null;

  @ApiProperty({ type: () => [ConductDeskAuthorityDto] })
  @Type(() => ConductDeskAuthorityDto)
  authority!: ConductDeskAuthorityDto[];

  @ApiProperty({ type: () => [ConductDeskPersonDto] })
  @Type(() => ConductDeskPersonDto)
  people!: ConductDeskPersonDto[];

  @ApiProperty({ description: 'More names matched than were answered' })
  people_truncated!: boolean;

  @ApiProperty({ type: () => [ConductDeskPurposeGrantDto] })
  @Type(() => ConductDeskPurposeGrantDto)
  purpose_grants!: ConductDeskPurposeGrantDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  purpose_next_cursor!: string | null;

  @ApiProperty({ type: () => [ConductDeskAssignmentDto] })
  @Type(() => ConductDeskAssignmentDto)
  assignments!: ConductDeskAssignmentDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  assignment_next_cursor!: string | null;
}
