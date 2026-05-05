import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum GuardianTitle {
  Mr = 'Mr',
  Mrs = 'Mrs',
  Ms = 'Ms',
  Dr = 'Dr',
  Prof = 'Prof',
  Rev = 'Rev',
}

export enum ContactMethod {
  SMS = 'sms',
  EMAIL = 'email',
  PHONE_CALL = 'phone_call',
  WHATSAPP = 'whatsapp',
  IN_APP = 'in_app',
}

export class CreateGuardianDto {
  @ApiProperty({
    description: 'Tenant UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  tenant_id!: string;

  @ApiPropertyOptional({
    description: 'Organization UUID',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsUUID()
  @IsOptional()
  organization_id?: string;

  @ApiPropertyOptional({
    description: 'Linked user UUID',
    example: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  })
  @IsUUID()
  @IsOptional()
  user_id?: string;

  @ApiPropertyOptional({
    description: 'Guardian title',
    enum: GuardianTitle,
    example: GuardianTitle.Mr,
  })
  @IsEnum(GuardianTitle)
  @IsOptional()
  title?: GuardianTitle;

  @ApiProperty({
    description: 'Guardian first name',
    example: 'James',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  first_name!: string;

  @ApiProperty({
    description: 'Guardian last name',
    example: 'Kamau',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  last_name!: string;

  @ApiProperty({
    description: 'Primary phone number',
    example: '+254712345678',
    minLength: 10,
    maxLength: 20,
  })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone_primary!: string;

  @ApiPropertyOptional({
    description: 'Secondary phone number',
    example: '+254722345678',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone_secondary?: string;

  @ApiPropertyOptional({
    description: 'Email address',
    example: 'james.kamau@email.com',
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({
    description: 'Physical address',
    example: '456 Moi Avenue, Nairobi',
  })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({
    description: 'City of residence',
    example: 'Nairobi',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({
    description: 'Postal code',
    example: '00100',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  postal_code?: string;

  @ApiPropertyOptional({
    description: 'Occupation',
    example: 'Engineer',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  occupation?: string;

  @ApiPropertyOptional({
    description: 'Employer name',
    example: 'Safaricom PLC',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  employer?: string;

  @ApiPropertyOptional({
    description: 'Work phone number',
    example: '+254733345678',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  work_phone?: string;

  @ApiPropertyOptional({
    description: 'National ID number',
    example: '12345678',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  national_id?: string;

  @ApiPropertyOptional({
    description: 'Profile photo URL',
    example: 'https://storage.example.com/photos/guardian.jpg',
  })
  @IsString()
  @IsOptional()
  photo_url?: string;

  @ApiPropertyOptional({
    description: 'Preferred language code',
    example: 'en',
    maxLength: 10,
    default: 'en',
  })
  @IsString()
  @IsOptional()
  @MaxLength(10)
  preferred_language?: string = 'en';

  @ApiPropertyOptional({
    description: 'Preferred contact method',
    enum: ContactMethod,
    example: ContactMethod.SMS,
    default: ContactMethod.SMS,
  })
  @IsEnum(ContactMethod)
  @IsOptional()
  preferred_contact_method?: ContactMethod = ContactMethod.SMS;

  @ApiPropertyOptional({
    description: 'Opt-in for SMS notifications',
    example: true,
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  sms_opt_in?: boolean = true;

  @ApiPropertyOptional({
    description: 'Opt-in for email notifications',
    example: true,
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  email_opt_in?: boolean = true;
}
