import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 53 FR-001 / FR-006: a role context (user_roles row) as the portal
 * reads it. Built by role-context-response.mapper.ts from named columns, never
 * by returning the Prisma row.
 */
export class ApiDtoErrorsRoleContextResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Always the caller tenant (server-derived)',
  })
  tenant_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;

  @ApiProperty({ maxLength: 100 })
  role!: string;

  @ApiProperty({ type: String, nullable: true })
  department!: string | null;

  @ApiProperty({ type: String, nullable: true })
  title!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: Date | null;
}

export class ApiDtoErrorsRoleContextPageResponseDto {
  @ApiProperty({ type: () => [ApiDtoErrorsRoleContextResponseDto] })
  items!: ApiDtoErrorsRoleContextResponseDto[];

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}
