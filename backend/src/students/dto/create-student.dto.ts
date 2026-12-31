import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsDateString,
  IsUUID,
  IsEnum,
  IsIn,
  MaxLength,
  Matches,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HasSinglePartName } from '../../common/ux/single-part-name.decorator';
import { IsFamilyLabel } from '../../common/ux/family-label.decorator';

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
  // FR-016: at least one name part (given OR family); a single name is valid.
  @ApiProperty({
    description:
      'Student given name. May be empty only when last_name is given; at least one name part is required.',
    example: 'John',
  })
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'create',
    given: 'first_name',
    family: 'last_name',
  })
  first_name!: string;

  @ApiPropertyOptional({
    description: 'Student middle name',
    example: 'Ochieng',
  })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  middle_name?: string;

  // FR-016: optional; an absent family name is persisted as '' (the column
  // is NOT NULL VarChar(100)), never fabricated.
  @ApiPropertyOptional({
    description: 'Student family name (optional; single-part names are valid)',
    example: 'Doe',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({
    description: 'Preferred / nickname',
    example: 'Johnny',
  })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  preferred_name?: string;

  @ApiProperty({
    description: 'Unique admission number',
    example: 'ADM-2025-001',
  })
  @IsString()
  // A whitespace-only required identifier passes IsString and renders blank.
  @Matches(/\S/, { message: 'admission_number must not be blank' })
  @MaxLength(100)
  admission_number!: string;

  @ApiProperty({
    description: 'Date of birth (ISO 8601)',
    example: '2010-03-15',
  })
  @IsDateString()
  date_of_birth!: string;

  @ApiProperty({
    description: 'Gender',
    example: 'male',
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
  })
  @IsString()
  @IsIn(['male', 'female', 'other', 'prefer_not_to_say'])
  @MaxLength(20)
  gender!: string;

  @ApiPropertyOptional({
    description: 'Nationality (ISO 3166-1 alpha-2)',
    example: 'KE',
  })
  @IsString()
  @MaxLength(2)
  @IsOptional()
  nationality?: string;

  @ApiPropertyOptional({
    description: 'National ID or birth certificate number',
    example: '12345678',
  })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  national_id?: string;

  @ApiPropertyOptional({
    description: 'Student email address',
    example: 'john.doe@school.edu',
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({
    description: 'Student phone number',
    example: '+254700000000',
    maxLength: 20,
  })
  @IsString()
  @IsOptional()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({
    description: 'Special needs description',
    example: 'Dyslexia support required',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  special_needs?: string;

  @ApiProperty({
    description: 'Enrollment date (ISO 8601)',
    example: '2025-01-10',
  })
  @IsDateString()
  enrollment_date!: string;

  // === Guardian Information (Structured) ===
  @ApiPropertyOptional({
    description:
      'Existing guardian to link. Must already be linked to a student of the same school; otherwise 404. Required to reuse a guardian whose phone or email matches (otherwise 409).',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  @IsOptional()
  guardian_id?: string;

  @ApiPropertyOptional({ description: 'Guardian title', example: 'Mr' })
  @IsString()
  @IsOptional()
  // → guardians.title VarChar(20); cap so an over-long value 400s not 500s.
  @MaxLength(20)
  guardian_title?: string;

  @ApiPropertyOptional({
    description: 'Guardian first name',
    example: 'James',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  guardian_first_name?: string;

  @ApiPropertyOptional({
    description: 'Guardian last name',
    example: 'Doe',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  guardian_last_name?: string;

  @ApiPropertyOptional({
    description: 'Guardian primary phone',
    example: '+254711111111',
  })
  @IsString()
  @IsOptional()
  // → guardians.phone_primary VarChar(20); cap so an over-long value 400s.
  @MaxLength(20)
  guardian_phone?: string;

  @ApiPropertyOptional({
    description: 'Guardian secondary phone',
    example: '+254722222222',
  })
  @IsString()
  @IsOptional()
  // → guardians.phone_secondary VarChar(20); cap so an over-long value 400s.
  @MaxLength(20)
  guardian_phone_secondary?: string;

  @ApiPropertyOptional({
    description: 'Guardian email address',
    example: 'james.doe@email.com',
  })
  @IsEmail()
  @IsOptional()
  guardian_email?: string;

  @ApiPropertyOptional({
    description: 'Guardian physical address',
    example: '123 Main St, Nairobi',
    maxLength: 500,
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  guardian_address?: string;

  @ApiPropertyOptional({
    description: 'Guardian occupation',
    example: 'Engineer',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  guardian_occupation?: string;

  @ApiPropertyOptional({
    description: 'Guardian employer name',
    example: 'Safaricom PLC',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  guardian_employer?: string;

  @ApiPropertyOptional({
    description: 'Relationship to student',
    example: 'father',
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  @IsFamilyLabel()
  guardian_relationship?: string;

  // === Medical Information (Structured) ===
  @ApiPropertyOptional({
    description: 'Blood group',
    example: 'O+',
    enum: BloodGroup,
  })
  @IsEnum(BloodGroup)
  @IsOptional()
  blood_group?: BloodGroup;

  @ApiPropertyOptional({
    description: 'Genotype',
    example: 'AA',
    enum: Genotype,
  })
  @IsEnum(Genotype)
  @IsOptional()
  genotype?: Genotype;

  @ApiPropertyOptional({
    description: 'Known allergies',
    example: 'Peanuts, Dust',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  known_allergies?: string;

  @ApiPropertyOptional({
    description: 'Current medications',
    example: 'Ventolin inhaler',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  current_medications?: string;

  @ApiPropertyOptional({
    description: 'Medical conditions',
    example: 'Asthma',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  medical_conditions?: string;

  @ApiPropertyOptional({
    description: 'Disabilities',
    example: 'None',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  disabilities?: string;

  @ApiPropertyOptional({
    description: 'Insurance provider name',
    example: 'NHIF',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  insurance_provider?: string;

  @ApiPropertyOptional({
    description: 'Insurance policy number',
    example: 'POL-123456',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  insurance_policy_number?: string;

  @ApiPropertyOptional({
    description: 'Emergency medical contact',
    example: '+254733333333',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  emergency_medical_contact?: string;

  @ApiPropertyOptional({
    description: 'Special dietary requirements',
    example: 'Vegetarian',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  special_dietary_requirements?: string;

  // === Academic Assignment ===
  @ApiPropertyOptional({
    description: 'Class section UUID',
    example: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  })
  @ValidateIf((dto: CreateStudentDto) =>
    Boolean(dto.class_section_id || dto.academic_year_id),
  )
  @CanonicalUuid()
  @IsUUID()
  class_section_id?: string;

  @ApiPropertyOptional({
    description: 'Academic year UUID',
    example: 'd4e5f6a7-b8c9-0123-defa-234567890123',
  })
  @ValidateIf((dto: CreateStudentDto) =>
    Boolean(dto.class_section_id || dto.academic_year_id),
  )
  @CanonicalUuid()
  @IsUUID()
  academic_year_id?: string;

  // === Tenant context ===
  // Derived server-side from the authenticated caller's profile — clients
  // must NOT supply these. Kept optional+whitelisted only so an accidentally
  // included value does not trip forbidNonWhitelisted; the create service
  // ignores any client-supplied value and always uses the profile tenant.
  @ApiPropertyOptional({
    description:
      'Tenant UUID — ignored if supplied; derived from authenticated user',
    example: 'e5f6a7b8-c9d0-1234-efab-345678901234',
  })
  @CanonicalUuid()
  @IsUUID()
  @IsOptional()
  tenant_id?: string;

  @ApiPropertyOptional({
    description:
      'Organization UUID — ignored if supplied; derived from authenticated user',
    example: 'f6a7b8c9-d0e1-2345-fabc-456789012345',
  })
  @CanonicalUuid()
  @IsUUID()
  @IsOptional()
  organization_id?: string;
}
