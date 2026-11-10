import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Operation ids are catalogue labels (domain.resource.action); the server rejects unknown ones. */
const OPERATION_ID = /^[a-z][a-z0-9_]*(\.[a-z0-9_-]+){1,4}$/;
const PURPOSE = /^[a-z][a-z0-9_.-]{1,63}$/;
const STAMP = /^[a-f0-9]{64}$/;

export class PrincipalCapabilitiesIssueGrantDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent; a retry with the same body returns the same grant' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The principal receiving the grant (never the caller)' })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ enum: ['SCHOOL', 'TENANT'] })
  @IsIn(['SCHOOL', 'TENANT'])
  scope_kind!: 'SCHOOL' | 'TENANT';

  @ApiPropertyOptional({ format: 'uuid', description: 'Leaf school; required when scope_kind is SCHOOL' })
  @ValidateIf((o: PrincipalCapabilitiesIssueGrantDto) => o.scope_kind === 'SCHOOL' || o.organization_id !== undefined)
  @IsUUID()
  organization_id?: string;

  @ApiProperty({ type: [String], description: 'Exact catalogued operation ids' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @Matches(OPERATION_ID, { each: true })
  operations!: string[];

  @ApiPropertyOptional({ type: [String], description: 'Allowed purposes; empty means any not forbidden' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  purposes?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Purposes this grant forbids' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  forbidden_purposes?: string[];

  @ApiProperty({ enum: ['NONE', 'REQUIRED'] })
  @IsIn(['NONE', 'REQUIRED'])
  mfa_condition!: 'NONE' | 'REQUIRED';

  @ApiPropertyOptional({ description: 'Whether the holder may pass these operations on' })
  @IsOptional()
  @IsBoolean()
  delegable?: boolean;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiProperty({ description: 'authority_stamp from the delegable read; a changed grantor is refused as stale' })
  @Matches(STAMP)
  grantor_authority_stamp!: string;
}

export class PrincipalCapabilitiesDelegableQueryDto {
  @ApiProperty({ enum: ['SCHOOL', 'TENANT'] })
  @IsIn(['SCHOOL', 'TENANT'])
  scope_kind!: 'SCHOOL' | 'TENANT';

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((o: PrincipalCapabilitiesDelegableQueryDto) => o.scope_kind === 'SCHOOL' || o.organization_id !== undefined)
  @IsUUID()
  organization_id?: string;
}

export class PrincipalCapabilitiesGrantListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  principal_id?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor: last grant id of the previous page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

class PrincipalCapabilitiesTransitionBaseDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 1, description: 'Version the caller last read (compare-and-set)' })
  @IsInt()
  @Min(1)
  expected_version!: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class PrincipalCapabilitiesRevokeGrantDto extends PrincipalCapabilitiesTransitionBaseDto {
  @ApiPropertyOptional({ format: 'date-time', description: 'Boundary; omitted or past means now' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_at?: string;
}

export class PrincipalCapabilitiesReinstateGrantDto extends PrincipalCapabilitiesTransitionBaseDto {
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiProperty({ description: 'authority_stamp from the delegable read' })
  @Matches(STAMP)
  grantor_authority_stamp!: string;
}

export class PrincipalCapabilitiesNarrowGrantDto extends PrincipalCapabilitiesTransitionBaseDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @Matches(OPERATION_ID, { each: true })
  operations?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  purposes?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  forbidden_purposes?: string[];

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Effective boundary; omitted or past means now' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_at?: string;
}

export class PrincipalCapabilitiesPermissionCheckDto {
  @ApiProperty()
  @Matches(OPERATION_ID)
  operation_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(PURPOSE)
  purpose?: string;
}

export class PrincipalCapabilitiesCustomRoleComponentDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @Matches(OPERATION_ID, { each: true })
  operations!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  purposes!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @Matches(PURPOSE, { each: true })
  forbidden_purposes!: string[];
}

export class PrincipalCapabilitiesComposeCustomRoleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ type: [PrincipalCapabilitiesCustomRoleComponentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => PrincipalCapabilitiesCustomRoleComponentDto)
  components!: PrincipalCapabilitiesCustomRoleComponentDto[];
}

export class PrincipalCapabilitiesExitFenceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  principal_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'date-time', description: 'Effective exit boundary' })
  @IsISO8601({ strict: true })
  effective_at!: string;
}

export class PrincipalCapabilitiesOrganizationQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}
