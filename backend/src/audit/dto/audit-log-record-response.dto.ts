import { ApiProperty } from '@nestjs/swagger';

/**
 * The audit_logs row echoed by POST /audit-logs (AuditService.record). Mirrors
 * the Prisma model's wire shape; `changes` is the client-reported telemetry
 * envelope, which is free-form JSON by design.
 */
export class AuditLogRecordResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  user_id!: string | null;

  @ApiProperty()
  action!: string;

  @ApiProperty()
  resource_type!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resource_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  school_id!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'Client-reported telemetry envelope (free-form JSON).',
  })
  changes!: Record<string, unknown> | null;

  @ApiProperty({ type: String, nullable: true })
  ip_address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  user_agent!: string | null;

  @ApiProperty()
  status!: string;

  @ApiProperty({ type: String, nullable: true })
  error_message!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
}
