import {
  IsString,
  IsEmail,
  IsOptional,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInstitutionDto {
  // Written to tenants.name VarChar(255).
  @ApiProperty({ description: 'Institution name' })
  @IsString()
  @MaxLength(255)
  name!: string;

  // Written to tenants.slug VarChar(255).
  @ApiPropertyOptional({ description: 'URL-friendly slug for the institution' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiProperty({ description: 'Admin email address' })
  @IsEmail()
  admin_email!: string;

  @ApiProperty({ description: 'Admin full name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  admin_name!: string;

  @ApiPropertyOptional({ description: 'Subscription plan ID' })
  @IsOptional()
  @IsUUID()
  plan_id?: string;
}
