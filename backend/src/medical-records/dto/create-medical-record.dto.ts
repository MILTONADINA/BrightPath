import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
  MaxLength,
  ArrayMaxSize,
  IsDateString,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum BloodGroup {
  A_POSITIVE = 'A+',
  A_NEGATIVE = 'A-',
  B_POSITIVE = 'B+',
  B_NEGATIVE = 'B-',
  AB_POSITIVE = 'AB+',
  AB_NEGATIVE = 'AB-',
  O_POSITIVE = 'O+',
  O_NEGATIVE = 'O-',
}

export enum Genotype {
  AA = 'AA',
  AS = 'AS',
  AC = 'AC',
  SS = 'SS',
  SC = 'SC',
}

export class ImmunizationRecord {
  @ApiProperty({ description: 'Vaccine name', example: 'BCG', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  vaccine!: string;

  @ApiProperty({
    description: 'Date administered (ISO-8601)',
    example: '2025-01-15',
  })
  @IsDateString()
  date!: string;

  @ApiPropertyOptional({ description: 'Number of doses', example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(20)
  doses?: number;
}

export class CreateMedicalRecordDto {
  // tenant_id is server-injected by the controller from the caller's JWT
  // (createDto.tenant_id = req.user.tenant_id) — the client must NOT supply it.
  // Optional here so an omitted value validates cleanly instead of 400-ing on
  // @IsUUID before the handler stamps it (mirrors the tenant_id pattern).
  @ApiPropertyOptional({
    description: 'Tenant UUID (server-injected; do not send)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({
    description: 'Student UUID',
    example: 'b1c2d3e4-f5a6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({
    description: 'Blood group',
    enum: BloodGroup,
    example: BloodGroup.O_POSITIVE,
  })
  @IsEnum(BloodGroup)
  @IsOptional()
  blood_group?: BloodGroup;

  @ApiPropertyOptional({
    description: 'Genotype',
    enum: Genotype,
    example: Genotype.AA,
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
    description: 'Immunization records',
    type: [ImmunizationRecord],
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ImmunizationRecord)
  @IsOptional()
  immunization_status?: ImmunizationRecord[];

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
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  insurance_policy_number?: string;

  @ApiPropertyOptional({
    description: 'Emergency medical contact',
    example: '+254712345678',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  emergency_medical_contact?: string;

  @ApiPropertyOptional({
    description: 'Special dietary requirements',
    example: 'Gluten-free',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  special_dietary_requirements?: string;
}
