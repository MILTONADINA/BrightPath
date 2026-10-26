import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AnalyticsFinancialTrendResponseDto,
  AnalyticsInsightsRefreshResponseDto,
  AnalyticsInsightsResponseDto,
} from './dto/analytics-money-response.dto';

export function AnalyticsInsightsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Get AI-powered school insights (cached 1hr, rate-limited 10/hr per tenant)',
    }),
    ApiOkResponse({ type: AnalyticsInsightsResponseDto }),
  );
}

export function AnalyticsInsightsRefreshResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Clear insights cache and regenerate' }),
    ApiCreatedResponse({ type: AnalyticsInsightsRefreshResponseDto }),
  );
}

export function AnalyticsFinancialTrendsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get financial trends' }),
    ApiOkResponse({ type: AnalyticsFinancialTrendResponseDto, isArray: true }),
  );
}

/** Dynamic payment-method keys map to exact fixed-decimal wire strings. */
export function AnalyticsRevenueByMethodResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get revenue by payment method' }),
    ApiOkResponse({
      schema: {
        type: 'object',
        additionalProperties: {
          type: 'string',
          pattern: '^\\d+\\.\\d{2}$',
          example: '125000.00',
        },
      },
    }),
  );
}

/** Class-level OpenAPI surface of the analytics engagement routes. */
export function ApiAnalyticsEngagement(): ClassDecorator {
  return applyDecorators(
    ApiTags('Analytics'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
  );
}
