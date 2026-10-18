import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TransportForbiddenResponse } from './transport-conflict-response.swagger';

/**
 * Class decorator for a transport controller whose every handler calls
 * `requireTenantId`: the Transport tag, bearer auth, and the 403 each handler
 * answers when the caller carries no tenant.
 */
export const TransportTenantScopedApi = () =>
  applyDecorators(
    ApiTags('Transport'),
    ApiBearerAuth('supabase-jwt'),
    TransportForbiddenResponse('tenant_required'),
  );
