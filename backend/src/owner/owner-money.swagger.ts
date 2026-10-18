import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import {
  OwnerAggregatedReportResponseDto,
  OwnerNetworkMetricsResponseDto,
  OwnerNetworkStatsResponseDto,
} from './dto/owner-money-response.dto';

export function OwnerNetworkStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get network statistics' }),
    ApiOkResponse({ type: OwnerNetworkStatsResponseDto }),
  );
}

export function OwnerNetworkMetricsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get aggregated network metrics' }),
    ApiOkResponse({ type: OwnerNetworkMetricsResponseDto }),
  );
}

export function OwnerAggregatedReportResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get aggregated analytics report' }),
    ApiOkResponse({ type: OwnerAggregatedReportResponseDto }),
  );
}
