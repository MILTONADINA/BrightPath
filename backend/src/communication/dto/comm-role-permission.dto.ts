import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Upsert a per-(role, channel) communication permission. The portal toggles one
 * flag at a time (`can_send` or `can_broadcast`) for a given role; `channel`
 * defaults to email. tenant_id is derived from the JWT.
 */
export class UpsertRolePermissionDto {
  @ApiProperty({ example: 'teacher' })
  @IsString()
  @MaxLength(50)
  role!: string;

  @ApiPropertyOptional({ example: 'email', default: 'email' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  channel?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_send?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_broadcast?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() requires_approval?: boolean;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  daily_limit?: number;
}
