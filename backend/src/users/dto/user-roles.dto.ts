import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsArray,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';
import { UpdateProfileAdminDto } from './update-profile-admin.dto';

/**
 * Assign a single role to a user (POST /user-roles).
 *
 * Mirrors the portal staff-import call which posts one role row at a time:
 * apps/portal/src/components/onboarding/steps/imports/hooks/useStaffImportSubmit.ts
 *
 * tenant_id in the body is ignored; organization_id selects a destination
 * school but is authorized against the caller's same-row role scope.
 */
export class AssignUserRoleDto {
  @ApiProperty({ description: 'Target user (profile) id', format: 'uuid' })
  @IsUUID('4')
  user_id!: string;

  @ApiProperty({ description: 'Role key to assign', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  role!: string;

  @ApiPropertyOptional({ description: 'Ignored — tenant derived from JWT' })
  @IsOptional()
  tenant_id?: string;

  @ApiPropertyOptional({
    description: 'Destination organization for the role grant',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  organization_id?: string;
}

/**
 * Replace the full set of roles for a user (PUT /user-roles/:id).
 *
 * Used by the admin EditUserRoleDialog and staff ManageRolesDialog — the portal
 * sends the complete desired role list; the service reconciles (insert missing,
 * delete removed) within the caller's tenant.
 */
export class SetUserRolesDto {
  @ApiProperty({
    description: 'Complete desired role list for the user',
    type: [String],
    example: ['teacher', 'hod'],
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  roles!: string[];

  @ApiPropertyOptional({
    description: 'Organization whose complete role set is being replaced',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  organization_id?: string;
}

/** Atomically update the editable profile fields and complete tenant role set. */
export class UpdateUserAccountDto extends UpdateProfileAdminDto {
  @ApiProperty({
    description: 'Complete desired role list for the user',
    type: [String],
    example: ['teacher', 'hod'],
  })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  roles!: string[];

  @ApiProperty({
    description:
      'Roles the screen showed before the edit; only changes from it are written',
    type: [String],
    example: ['teacher'],
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  shown_roles!: string[];

  @ApiPropertyOptional({
    description: 'Organization whose profile role set is being replaced',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  organization_id?: string;
}
