import { IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-005 / FR-006: the client supplies only its idempotency key and, optionally, the
 * scale version it expects. The input value, unit, label and points are derived by the
 * server from the stored result and the scale in force; any other field is rejected
 * by the global whitelist (forbidNonWhitelisted).
 */
export class ResultMappingDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry returns the same mapping version.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Scale version the client expects to map under. A different scale in force is refused (409 GRADING.SCALE.STALE).',
  })
  @IsOptional()
  @IsUUID('4')
  expected_scale_version_id?: string;
}
