import { applyDecorators, type CanActivate, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyNotFoundDoc } from './locale-policy-route.decorators';

// SV-2: reject support and tenant sessions before looking up a platform grant.
const operatorSession: CanActivate = {
  canActivate(context) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    requestGrantPrincipalId(request);
    return request.user.tenant_id == null;
  },
};

/**
 * Class-level stack of the control-plane lifecycle controllers: admission first
 * (404 while not admitted), authentication, then a live platform-operator grant.
 * Drafting or approval authority for the family is checked again in the service.
 */
export const LocalePolicyControlRoutes = () =>
  applyDecorators(
    ApiTags('Locale Policy'),
    ApiBearerAuth('supabase-jwt'),
    ApiForbiddenResponse({
      description:
        'Platform operator authority missing, LOCALE.CONTROL.NOT_AUTHORIZED or LOCALE.CONTROL.SAME_OPERATOR',
    }),
    ApiConflictResponse({
      description:
        'LOCALE.LIFECYCLE.ALREADY_PUBLISHED, STALE_BASE or VERSION_EXISTS; IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    }),
    LocalePolicyNotFoundDoc(),
    UseGuards(
      LocalePolicyAdmissionGuard,
      SupabaseGuard,
      operatorSession,
      PlatformOperatorGrantGuard,
    ),
  );
