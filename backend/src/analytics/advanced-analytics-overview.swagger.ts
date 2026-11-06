import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { AdvancedAnalyticsOverviewResponseDto } from './dto/advanced-analytics-overview-response.dto';

/** Keep the controller's response contract explicit without growing its cap. */
export function AdvancedAnalyticsOverviewResponse(): MethodDecorator {
  return applyDecorators(
    ApiOkResponse({
      description: 'Analytics overview returned',
      type: AdvancedAnalyticsOverviewResponseDto,
    }),
  );
}
