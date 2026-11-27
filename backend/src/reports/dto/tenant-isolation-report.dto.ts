import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

/** Feature 37 FR-011: path parameter of GET /reports/:projection. */
export class TenantIsolationReportParamsDto {
  @ApiProperty({
    description: 'Registered projection name (lowercase, digits, hyphens)',
    pattern: '^[a-z][a-z0-9-]{1,63}$',
  })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]{1,63}$/)
  projection!: string;
}

export class TenantIsolationReportQueryDto {
  @ApiPropertyOptional({
    description: 'Page size (1-100, default 25)',
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Opaque cursor from meta.nextCursor (bound to caller, scope and version)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;
}

export class TenantIsolationReportConsistencyDto {
  @ApiProperty({
    enum: [
      'EMPTY',
      'LIVE',
      'SNAPSHOT',
      'CAPPED',
      'SOURCE_CHANGED',
      'SCOPE_CHANGED',
      'TIMED_OUT',
      'ESTIMATE',
    ],
  })
  label!: string;
  @ApiProperty({ type: [String] }) labels!: string[];
  @ApiProperty() complete_exact_cohort!: boolean;
  @ApiProperty() as_of!: string;
  @ApiProperty() statement!: string;
}

export class TenantIsolationReportResponseDto {
  @ApiProperty() projection!: string;
  @ApiProperty() version!: string;
  @ApiProperty() rule_version!: string;
  @ApiProperty({ type: TenantIsolationReportConsistencyDto })
  consistency!: TenantIsolationReportConsistencyDto;
  @ApiProperty({ description: 'Plain statement of the authorized cohort' })
  cohort!: string;
  @ApiProperty({
    description:
      'MINIMUM_AGGREGATE (per-school counts) or NETWORK (attributed rows, per-school and per-currency totals)',
    type: 'object',
    additionalProperties: true,
  })
  result!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true })
  meta!: Record<string, unknown>;
}
