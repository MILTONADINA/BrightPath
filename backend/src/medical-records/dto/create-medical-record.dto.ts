import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsEnum,
  IsOptional,
  IsArray,
  ValidateNested,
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
  @ApiProperty({ description: 'Vaccine name', example: 'BCG' })
  @IsString()
  vaccine!: string;

  @ApiProperty({ description: 'Date administered', example: '2025-01-15' })
  @IsString()
  date!: string;

  @ApiPropertyOptional({ description: 'Number of doses', example: 2 })
  @IsOptional()
  doses?: number;
}

export class CreateMedicalRecordDto {
  @ApiProperty({
    description: 'Tenant UUID',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  tenant_id!: string;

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
  })
  @IsString()
  @IsOptional()
  known_allergies?: string;

  @ApiPropertyOptional({
    description: 'Current medications',
    example: 'Ventolin inhaler',
  })
  @IsString()
  @IsOptional()
  current_medications?: string;

  @ApiPropertyOptional({ description: 'Medical conditions', example: 'Asthma' })
  @IsString()
  @IsOptional()
  medical_conditions?: string;

  @ApiPropertyOptional({ description: 'Disabilities', example: 'None' })
  @IsString()
  @IsOptional()
  disabilities?: string;

  @ApiPropertyOptional({
    description: 'Immunization records',
    type: [ImmunizationRecord],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImmunizationRecord)
  @IsOptional()
  immunization_status?: ImmunizationRecord[];

  @ApiPropertyOptional({
    description: 'Insurance provider name',
    example: 'NHIF',
  })
  @IsString()
  @IsOptional()
  insurance_provider?: string;

  @ApiPropertyOptional({
    description: 'Insurance policy number',
    example: 'POL-123456',
  })
  @IsString()
  @IsOptional()
  insurance_policy_number?: string;

  @ApiPropertyOptional({
    description: 'Emergency medical contact',
    example: '+254712345678',
  })
  @IsString()
  @IsOptional()
  emergency_medical_contact?: string;

  @ApiPropertyOptional({
    description: 'Special dietary requirements',
    example: 'Gluten-free',
  })
  @IsString()
  @IsOptional()
  special_dietary_requirements?: string;
}
