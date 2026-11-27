import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsOptional,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RoleContextPageQueryDto {
  @ApiPropertyOptional({ description: 'Last role-context id from prior page' })
  @IsOptional()
  @IsUUID('4')
  cursor?: string;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take = 50;
}

/**
 * Feature 53 FR-004: the tenant is derived ONLY from the signed principal, so
 * the DTO has no tenant field; a body `tenant_id` is rejected as
 * VALIDATION.FIELD.AUTHORITY_REJECTED. `role` and `organization_id` are
 * declared grant-target inputs (AUTHORITY_FIELD_DECLARATION_EXCEPTIONS).
 */
export class CreateRoleContextDto {
  @ApiProperty({ description: 'User ID', format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  user_id!: string;

  @ApiProperty({ description: 'Role name', example: 'teacher', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  role!: string;

  @ApiPropertyOptional({
    description: 'Destination organization for the role grant',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('4')
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Department context', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  department?: string;

  @ApiPropertyOptional({ description: 'Title context', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}

export class UpdateRoleContextDto {
  @ApiPropertyOptional({ description: 'Role name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;

  @ApiPropertyOptional({ description: 'Department context', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  department?: string;

  @ApiPropertyOptional({ description: 'Title context', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}
