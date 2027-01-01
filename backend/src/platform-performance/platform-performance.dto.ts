import { ApiProperty } from '@nestjs/swagger';

export class PlatformPerformanceFigures {
  @ApiProperty()
  request_count!: number;

  @ApiProperty({ description: 'Requests answered with status 500 or above' })
  error_count!: number;

  @ApiProperty({ type: Number, nullable: true })
  average_latency_ms!: number | null;
}

export class PlatformPerformanceHourDto extends PlatformPerformanceFigures {
  @ApiProperty({ format: 'date-time' })
  hour!: string;
}

export class PlatformPerformanceEndpointDto extends PlatformPerformanceFigures {
  @ApiProperty()
  method!: string;

  @ApiProperty({ description: 'Route template' })
  route!: string;

  @ApiProperty()
  max_latency_ms!: number;
}

export class PlatformPerformanceDto extends PlatformPerformanceFigures {
  @ApiProperty()
  window_hours!: number;

  @ApiProperty({ type: [PlatformPerformanceHourDto], maxItems: 24 })
  hourly!: PlatformPerformanceHourDto[];

  @ApiProperty({ type: [PlatformPerformanceEndpointDto], maxItems: 100 })
  endpoints!: PlatformPerformanceEndpointDto[];

  @ApiProperty()
  endpoints_truncated!: boolean;
}
