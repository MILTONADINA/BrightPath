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
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  @IsOptional()
  organization_id?: string;

  @IsUUID()
  @IsOptional()
  user_id?: string;

  @IsEnum(GuardianTitle)
  @IsOptional()
  title?: GuardianTitle;

  @IsString()
  @MaxLength(255)
  first_name: string;

  @IsString()
  @MaxLength(255)
  last_name: string;

  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone_primary: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone_secondary?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  city?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  postal_code?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  occupation?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  employer?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  work_phone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  national_id?: string;

  @IsString()
  @IsOptional()
  photo_url?: string;

  @IsString()
  @IsOptional()
  @MaxLength(10)
  preferred_language?: string = 'en';

  @IsEnum(ContactMethod)
  @IsOptional()
  preferred_contact_method?: ContactMethod = ContactMethod.SMS;

  @IsBoolean()
  @IsOptional()
  sms_opt_in?: boolean = true;

  @IsBoolean()
  @IsOptional()
  email_opt_in?: boolean = true;
}
