import { IsString, IsEmail, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInstitutionDto {
  @ApiProperty({ description: 'Institution name' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'URL-friendly slug for the institution' })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({ description: 'Admin email address' })
  @IsEmail()
  admin_email!: string;

  @ApiProperty({ description: 'Admin full name' })
  @IsString()
  admin_name!: string;

  @ApiPropertyOptional({ description: 'Subscription plan ID' })
  @IsOptional()
  @IsString()
  plan_id?: string;
}
