import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 53 FR-001 / FR-006: identity lookups return only these columns.
 * A miss returns a null body (no cross-tenant existence signal).
 */
export class ApiDtoErrorsIdentityResponseDto {
  @ApiProperty({ format: 'uuid', description: 'user_identity row id' })
  id!: string;

  @ApiProperty({ description: 'The caller-visible username' })
  username!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Last recorded re-authentication, if any',
  })
  last_reauth_at!: Date | string | null;
}

export class ApiDtoErrorsIdentityByUsernameResponseDto {
  @ApiProperty({ format: 'uuid', description: 'user_identity row id' })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'The identity owner (caller)' })
  user_id!: string;

  @ApiProperty({ description: 'The caller-visible username' })
  username!: string;
}

/** Admin directory lookup inside the caller's tenant and school scope. */
export class ApiDtoErrorsTenantProfileIdentityResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  full_name!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Always the caller tenant (the query is tenant-scoped)',
  })
  tenant_id!: string | null;
}

export class ApiDtoErrorsUsernameExistsResponseDto {
  @ApiProperty({ description: 'Whether the username is taken in the tenant' })
  exists!: boolean;
}

export class ApiDtoErrorsUsernameValidationResponseDto {
  @ApiProperty({ description: 'Whether the username format is acceptable' })
  valid!: boolean;

  @ApiProperty({ description: 'Whether the username is free in the tenant' })
  available!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Constant guidance text; null when valid and available',
  })
  error!: string | null;
}
