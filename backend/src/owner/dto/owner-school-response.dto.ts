import { ApiProperty } from '@nestjs/swagger';

export class OwnerSchoolResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  type!: string | null;

  @ApiProperty({ type: String, nullable: true })
  level!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true })
  country!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  is_active!: boolean | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  principal_id!: string | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  created_at!: Date | null;

  @ApiProperty({ type: Date, format: 'date-time', nullable: true })
  updated_at!: Date | null;
}

export class OwnerSchoolProvisioningResponseDto {
  @ApiProperty({ enum: ['completed', 'not_found'] })
  status!: 'completed' | 'not_found';

  @ApiProperty({ format: 'uuid', nullable: true, required: false })
  school_id?: string;
}

export class AvailablePrincipalResponseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Auth user identifier accepted by assign-principal',
  })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  full_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;
}
