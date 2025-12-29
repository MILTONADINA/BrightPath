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
  @IsString()
  vaccine: string;

  @IsString()
  date: string;

  @IsOptional()
  doses?: number;
}

export class CreateMedicalRecordDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  student_id: string;

  @IsEnum(BloodGroup)
  @IsOptional()
  blood_group?: BloodGroup;

  @IsEnum(Genotype)
  @IsOptional()
  genotype?: Genotype;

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

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImmunizationRecord)
  @IsOptional()
  immunization_status?: ImmunizationRecord[];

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
}
