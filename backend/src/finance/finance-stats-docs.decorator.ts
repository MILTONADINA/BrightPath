import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import {
  FinanceStatsResponseDto,
  FinanceSummaryStatsResponseDto,
} from './dto/finance-stats-response.dto';

export const ApiFinanceStats = (summary: string) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiOkResponse({ type: FinanceStatsResponseDto }),
  );

export const ApiFinanceSummaryStats = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Dashboard summary stats (FinanceSummaryStats shape)',
    }),
    ApiOkResponse({ type: FinanceSummaryStatsResponseDto }),
  );
