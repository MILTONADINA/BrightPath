import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsUrl,
} from 'class-validator';
import { IsNotCapabilityUrl } from '../../common/decorators/is-not-capability-url.decorator';

/**
 * DTO for updating user profile
 * Used by PATCH /users/me/profile
 */
export class UpdateProfileDto {
  @ApiPropertyOptional({ description: 'Full name', example: 'Jane Doe' })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(255, { message: 'Name must not exceed 255 characters' })
  full_name?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '+254712345678',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Phone must not exceed 20 characters' })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Avatar image URL',
    example: 'https://example.com/avatar.png',
  })
  @IsOptional()
  @IsUrl({}, { message: 'Avatar URL must be a valid URL' })
  @IsNotCapabilityUrl()
  avatar_url?: string;

  @ApiPropertyOptional({ description: 'Gender', example: 'female' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;
}
