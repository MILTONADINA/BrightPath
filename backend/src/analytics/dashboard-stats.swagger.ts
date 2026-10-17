import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { DashboardStatsResponseDto } from './dto/dashboard-stats-response.dto';

/** Keep the controller's response contract explicit without growing its cap. */
export function DashboardStatsResponse(): MethodDecorator {
  return applyDecorators(ApiOkResponse({ type: DashboardStatsResponseDto }));
}
