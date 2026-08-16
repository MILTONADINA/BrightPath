import {
  IsString,
  IsOptional,
  IsObject,
  IsIn,
  ValidateNested,
  IsDateString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const HOD_DELEGATION_PERMISSIONS = [
  'verify_grades',
  'approve_courses',
  'send_communications',
  'view_reports',
  'manage_staff',
] as const;
export type HodDelegationPermission =
  (typeof HOD_DELEGATION_PERMISSIONS)[number];

export class DelegationPermissionScopeDto {
  @ApiProperty({ enum: HOD_DELEGATION_PERMISSIONS })
  @IsIn(HOD_DELEGATION_PERMISSIONS)
  permission!: HodDelegationPermission;
}

export class CreateDelegationDto {
  @ApiProperty({
    description: 'User ID of the delegate (person receiving delegation)',
    format: 'uuid',
  })
  @IsUUID()
  delegate_id!: string;

  @ApiProperty({
    description: 'Permission scope object defining what is delegated',
  })
  @IsObject()
  @ValidateNested()
  @Type(() => DelegationPermissionScopeDto)
  permission_scope!: DelegationPermissionScopeDto;

  @ApiPropertyOptional({ description: 'Delegation start date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'Delegation end date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Reason for the delegation' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
