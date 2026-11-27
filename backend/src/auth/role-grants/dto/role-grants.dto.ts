import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  FIRST_SCHOOL_ROLES,
  type FirstSchoolRole,
} from '../first-school-role.catalogue';

/** BP-GRANT-ISSUE-001: issue one effective-dated role grant at one leaf school. */
export class RoleGrantIssueDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent; a retry with the same body returns the same grant',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The principal receiving the grant (never the caller)',
  })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({
    enum: FIRST_SCHOOL_ROLES,
    description:
      'One OWNER-GRANT-001 role; platform_operator is never issued here',
  })
  @IsIn(FIRST_SCHOOL_ROLES)
  role!: FirstSchoolRole;

  @ApiProperty({ format: 'uuid', description: 'The ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Target tenant; honoured only for the platform operator, otherwise it must equal the session tenant',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Start of the grant window; omitted means now; never in the past',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'End of the grant window (exclusive); omitted means open-ended',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;
}

/** BP-GRANT-REVOKE-001: revoke one grant; recorded as a new fact. */
export class RoleGrantRevokeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a retry returns the first revocation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Grant tenant; honoured only for the platform operator, otherwise it must equal the session tenant',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiPropertyOptional({ maxLength: 500, description: 'Recorded reason' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/**
 * Grant-rewire review F5: a live platform operator grants platform_operator
 * to ANOTHER existing, active profile (never the caller).
 */
export class PlatformGrantIssueDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent; a retry with the same body returns the same grant',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The existing, active profile receiving the platform operator role (never the caller)',
  })
  @IsUUID()
  principal_id!: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Recorded reason (stored as a digest)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/** One role grant as issued or revoked. */
export class RoleGrantViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Null only for a PLATFORM (platform operator) grant',
  })
  tenant_id!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Null only for a PLATFORM (platform operator) grant',
  })
  organization_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  principal_id!: string;

  @ApiProperty({ enum: FIRST_SCHOOL_ROLES })
  role!: FirstSchoolRole;

  @ApiProperty({ format: 'uuid' })
  granted_by!: string;

  @ApiProperty({ format: 'date-time' })
  effective_from!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;

  @ApiProperty({ enum: ['ACTIVE', 'REVOKED'] })
  state!: 'ACTIVE' | 'REVOKED';

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;

  @ApiProperty({ description: 'True when this answers a retried intent' })
  replayed!: boolean;
}
