import { ApiProperty } from '@nestjs/swagger';

/** Feature 53 FR-001 / FR-006: public and platform database health bodies. */
export class ApiDtoErrorsHealthStatusResponseDto {
  @ApiProperty({ example: 'ok' })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  timestamp!: string;
}

export class ApiDtoErrorsDatabaseConnectivityResponseDto {
  @ApiProperty({ description: 'Whether SELECT 1 succeeded' })
  connected!: boolean;
}

export class ApiDtoErrorsDatabaseFunctionHealthDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  exists!: boolean;

  @ApiProperty()
  executable!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  lastChecked!: string;
}

export class ApiDtoErrorsDatabasePerformanceDto {
  @ApiProperty({ type: 'integer', minimum: 0, description: 'Milliseconds' })
  averageResponseTime!: number;

  @ApiProperty({ type: 'integer', minimum: 0 })
  slowQueries!: number;
}

export class ApiDtoErrorsDatabaseHealthResponseDto {
  @ApiProperty()
  isHealthy!: boolean;

  @ApiProperty({ enum: ['connected', 'disconnected'] })
  connectivity!: string;

  @ApiProperty({ type: () => [ApiDtoErrorsDatabaseFunctionHealthDto] })
  functions!: ApiDtoErrorsDatabaseFunctionHealthDto[];

  @ApiProperty({ type: () => ApiDtoErrorsDatabasePerformanceDto })
  performance!: ApiDtoErrorsDatabasePerformanceDto;

  @ApiProperty({ type: String, format: 'date-time' })
  lastChecked!: string;
}

/** GET /health/detailed: 200 when healthy, 503 with the same body otherwise. */
export class ApiDtoErrorsDetailedHealthResponseDto {
  @ApiProperty({ enum: ['healthy', 'degraded', 'unhealthy'] })
  status!: string;

  @ApiProperty({ description: 'Deployed commit SHA or package version' })
  version!: string;

  @ApiProperty({ enum: ['vercel', 'local'] })
  provider!: string;

  @ApiProperty({ type: 'integer', minimum: 0, description: 'Seconds' })
  uptime!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: {
      type: 'object',
      properties: { status: { type: 'string', enum: ['up', 'down'] } },
    },
    description: 'Per-dependency up/down status keyed by dependency name',
  })
  checks!: Record<string, { status: 'up' | 'down' }>;
}
