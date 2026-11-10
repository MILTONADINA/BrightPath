import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * The class header shared by the finance route controllers: the Finance tag,
 * the bearer scheme, the `finance` path and the Supabase and role guards. Auth
 * responses (401/403) are documented unless a controller documents none. The
 * decorators apply in the order the hand-written header did, so the generated
 * OpenAPI document is unchanged.
 */
export function FinanceRouteController(
  options: { documentAuthResponses: boolean } = { documentAuthResponses: true },
) {
  const authResponses = options.documentAuthResponses
    ? [
        ApiForbiddenResponse({ description: 'Forbidden' }),
        ApiUnauthorizedResponse({ description: 'Unauthorized' }),
      ]
    : [];
  return applyDecorators(
    UseGuards(SupabaseGuard, RolesGuard),
    Controller('finance'),
    ...authResponses,
    ApiBearerAuth('supabase-jwt'),
    ApiTags('Finance'),
  );
}
