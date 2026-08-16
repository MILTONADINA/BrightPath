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
 * tenant_id / school_id in the body are IGNORED — the canonical tenant is
 * derived from the caller's JWT to prevent cross-tenant writes.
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

  @ApiPropertyOptional({ description: 'Ignored — resolved server-side' })
  @IsOptional()
  school_id?: string;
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
}
