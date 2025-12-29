import {
  IsString,
  IsEnum,
  IsBoolean,
  IsUUID,
  IsOptional,
} from 'class-validator';

export enum GuardianRelationship {
  MOTHER = 'mother',
  FATHER = 'father',
  GUARDIAN = 'guardian',
  GRANDMOTHER = 'grandmother',
  GRANDFATHER = 'grandfather',
  AUNT = 'aunt',
  UNCLE = 'uncle',
  SIBLING = 'sibling',
  OTHER = 'other',
}

export enum CustodyRights {
  FULL = 'full',
  PARTIAL = 'partial',
  NONE = 'none',
}

export class LinkGuardianToStudentDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  student_id: string;

  @IsUUID()
  guardian_id: string;

  @IsEnum(GuardianRelationship)
  relationship: GuardianRelationship;

  @IsBoolean()
  @IsOptional()
  is_primary_contact?: boolean = false;

  @IsBoolean()
  @IsOptional()
  is_emergency_contact?: boolean = true;

  @IsBoolean()
  @IsOptional()
  can_pickup?: boolean = true;

  @IsEnum(CustodyRights)
  @IsOptional()
  custody_rights?: CustodyRights;

  @IsString()
  @IsOptional()
  notes?: string;
}
