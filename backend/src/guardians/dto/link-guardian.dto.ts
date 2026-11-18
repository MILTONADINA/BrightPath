import {
  IsString,
  IsEnum,
  IsBoolean,
  IsUUID,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiPropertyOptional({
    description:
      'Tenant UUID. Server-derived from the authenticated JWT — the ' +
      'controller always overwrites this from req.user.tenant_id, so the ' +
      'client may (and should) omit it.',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  @IsOptional()
  tenant_id?: string;

  @ApiProperty({
    description: 'Student UUID to link',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Guardian UUID to link',
    example: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  })
  @IsUUID()
  guardian_id!: string;

  @ApiProperty({
    description: 'Relationship to the student',
    enum: GuardianRelationship,
    example: GuardianRelationship.FATHER,
  })
  @IsEnum(GuardianRelationship)
  relationship!: GuardianRelationship;

  @ApiPropertyOptional({
    description: 'Whether this guardian is the primary contact',
    example: false,
    default: false,
  })
  // No `= false` initializer: PartialType re-seeds field initializers onto every
  // PATCH instance, which silently reset omitted flags. The DB column default
  // (false) supplies the create default instead.
  @IsBoolean()
  @IsOptional()
  is_primary_contact?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this guardian is an emergency contact',
    example: true,
    default: true,
  })
  // No initializer (see is_primary_contact) — DB default (true) supplies create.
  @IsBoolean()
  @IsOptional()
  is_emergency_contact?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this guardian can pick up the student',
    example: true,
    default: true,
  })
  // No initializer (see is_primary_contact) — DB default (true) supplies create.
  @IsBoolean()
  @IsOptional()
  can_pickup?: boolean;

  @ApiPropertyOptional({
    description: 'Custody rights level',
    enum: CustodyRights,
    example: CustodyRights.FULL,
  })
  @IsEnum(CustodyRights)
  @IsOptional()
  custody_rights?: CustodyRights;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Additional notes',
    example: 'Lives abroad, available by phone',
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  notes?: string;
}
