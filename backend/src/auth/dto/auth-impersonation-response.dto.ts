import { ApiProperty } from '@nestjs/swagger';

/** Feature 53 FR-001 / FR-006: impersonation read and lifecycle responses. */
export class ApiDtoErrorsImpersonationLogItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  impersonator_id!: string;

  @ApiProperty({ required: false })
  impersonator_name?: string;

  @ApiProperty({ format: 'uuid' })
  target_user_id!: string;

  @ApiProperty({ required: false })
  target_user_name?: string;

  @ApiProperty({ format: 'uuid', description: 'The caller tenant' })
  tenant_id!: string;

  @ApiProperty({ required: false })
  reason?: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  started_at!: string | null;

  @ApiProperty({ required: false, format: 'date-time' })
  ended_at?: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  actions_performed!: number;
}

export class ApiDtoErrorsImpersonationPageInfoDto {
  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ApiDtoErrorsImpersonationLogPageResponseDto {
  @ApiProperty({ type: () => [ApiDtoErrorsImpersonationLogItemDto] })
  items!: ApiDtoErrorsImpersonationLogItemDto[];

  @ApiProperty({ type: 'integer', minimum: 0 })
  total!: number;

  @ApiProperty({ type: () => ApiDtoErrorsImpersonationPageInfoDto })
  pageInfo!: ApiDtoErrorsImpersonationPageInfoDto;
}

export class ApiDtoErrorsImpersonationStatsResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0 })
  total_sessions!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  active_sessions!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  unique_impersonators!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  unique_targets!: number;

  @ApiProperty({ type: Number, minimum: 0 })
  avg_session_duration_minutes!: number;
}

export class ApiDtoErrorsImpersonationSessionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  admin_id!: string;

  @ApiProperty({ format: 'uuid' })
  target_user_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  target_tenant_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  started_at!: Date | string;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: Date | string;
}

export class ApiDtoErrorsImpersonationStartResponseDto {
  @ApiProperty({ type: () => ApiDtoErrorsImpersonationSessionDto })
  session!: ApiDtoErrorsImpersonationSessionDto;

  @ApiProperty({ description: 'Opaque impersonation session handle' })
  token!: string;
}
