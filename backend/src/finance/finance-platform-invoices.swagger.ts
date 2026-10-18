import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { PlatformSubscriptionInvoicesPageResponseDto } from './dto/platform-subscription-invoice-response.dto';

export function FinancePlatformInvoiceListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary:
        'Subscription invoices across ALL tenants, with row count and cross-tenant totals (platform admin)',
    }),
    ApiOkResponse({ type: PlatformSubscriptionInvoicesPageResponseDto }),
  );
}
