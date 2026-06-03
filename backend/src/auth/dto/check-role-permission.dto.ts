import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, MaxLength } from 'class-validator';

export class CheckRolePermissionDto {
  @ApiProperty({ description: 'User ID to check' })
  @IsUUID('4')
  userId!: string;

  @ApiProperty({ description: 'Action to check permission for' })
  @IsString()
  @MaxLength(255)
  action!: string;

  @ApiProperty({ description: 'Entity type for the permission check' })
  @IsString()
  @MaxLength(255)
  entityType!: string;

  @ApiPropertyOptional({ description: 'Specific entity ID' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  entityId?: string;
}
