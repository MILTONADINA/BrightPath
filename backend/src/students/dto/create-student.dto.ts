import {
  IsString,
  IsOptional,
  IsEmail,
  IsDateString,
  IsUUID,
} from 'class-validator';

// Enums matching DB constraints
export enum BloodGroup {
  'A+' = 'A+',
  'A-' = 'A-',
  'B+' = 'B+',
  'B-' = 'B-',
  'AB+' = 'AB+',
  'AB-' = 'AB-',
  'O+' = 'O+',
  'O-' = 'O-',
}

export enum Genotype {
  AA = 'AA',
  AS = 'AS',
  AC = 'AC',
  SS = 'SS',
  SC = 'SC',
}

export class CreateStudentDto {
  // === Personal Information ===
  @IsString()
  first_name: string;

  @IsString()
  @IsOptional()
  middle_name?: string;

  @IsString()
  last_name: string;

  @IsString()
  @IsOptional()
  preferred_name?: string;

  @IsString()
  admission_number: string;

  @IsDateString()
  date_of_birth: string;

  @IsString()
  gender: string;

  @IsString()
  @IsOptional()
  nationality?: string;

  @IsString()
  @IsOptional()
  national_id?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  special_needs?: string;

  @IsDateString()
  enrollment_date: string;

  // === Guardian Information (Structured) ===
  @IsString()
  @IsOptional()
  guardian_title?: string;

  @IsString()
  @IsOptional()
  guardian_first_name?: string;

  @IsString()
  @IsOptional()
  guardian_last_name?: string;

  @IsString()
  @IsOptional()
  guardian_phone?: string;

  @IsString()
  @IsOptional()
  guardian_phone_secondary?: string;

  @IsEmail()
  @IsOptional()
  guardian_email?: string;

  @IsString()
  @IsOptional()
  guardian_address?: string;

  @IsString()
  @IsOptional()
  guardian_occupation?: string;

  @IsString()
  @IsOptional()
  guardian_employer?: string;

  @IsString()
  @IsOptional()
  guardian_relationship?: string;

  // === Medical Information (Structured) ===
  @IsString()
  @IsOptional()
  blood_group?: string;

  @IsString()
  @IsOptional()
  genotype?: string;

  @IsString()
  @IsOptional()
  known_allergies?: string;

  @IsString()
  @IsOptional()
  current_medications?: string;

  @IsString()
  @IsOptional()
  medical_conditions?: string;

  @IsString()
  @IsOptional()
  disabilities?: string;

  @IsString()
  @IsOptional()
  insurance_provider?: string;

  @IsString()
  @IsOptional()
  insurance_policy_number?: string;

  @IsString()
  @IsOptional()
  emergency_medical_contact?: string;

  @IsString()
  @IsOptional()
  special_dietary_requirements?: string;

  // === Academic Assignment ===
  @IsUUID()
  @IsOptional()
  class_section_id?: string;

  @IsUUID()
  @IsOptional()
  academic_year_id?: string;

  // === Tenant context (injected from controller) ===
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  organization_id: string;
}
