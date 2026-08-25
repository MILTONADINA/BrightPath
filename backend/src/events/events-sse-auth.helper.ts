import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { MustChangePasswordGuard } from '../auth/must-change-password.guard';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';

export type SseAccessPolicy =
  SubscriptionGuard | MustChangePasswordGuard | MfaPolicyGuard;

/** Build the same policy guards, in the same order, as the REST pipeline. */
export function createSseAccessPolicies(
  prisma: PrismaService,
  cache: CacheService,
): ReadonlyArray<SseAccessPolicy> {
  const reflector = new Reflector();
  return [
    new SubscriptionGuard(reflector, prisma, cache),
    new MustChangePasswordGuard(reflector, prisma),
    new MfaPolicyGuard(reflector, prisma),
  ];
}

/** Evaluate policy guards without route metadata that could bypass a policy. */
export async function enforceSseAccessPolicies(
  token: string,
  policies: ReadonlyArray<SseAccessPolicy>,
): Promise<void> {
  const bareHandler = () => undefined;
  class SseStreamPolicyTarget {}
  const request = { headers: { authorization: `Bearer ${token}` } };
  const context = {
    getHandler: () => bareHandler,
    getClass: () => SseStreamPolicyTarget,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  for (const policy of policies) {
    if (!(await policy.canActivate(context))) {
      throw new ForbiddenException('Access policy denied');
    }
  }
}

/** Authenticate the query-token transport with the same principal checks as REST. */
export async function authenticateSsePrincipal(
  token: string,
  config: ConfigService,
  principalValidator: SupabaseStrategy,
) {
  if (!token) {
    throw new UnauthorizedException('Missing token query parameter');
  }
  const secret = config.get<string>('SUPABASE_JWT_SECRET');
  if (!secret) {
    throw new UnauthorizedException('Server misconfigured: missing JWT secret');
  }
  const supabaseUrl =
    config.get<string>('SUPABASE_URL') ||
    config.get<string>('VITE_SUPABASE_URL');
  if (!supabaseUrl) {
    throw new UnauthorizedException(
      'Server misconfigured: missing Supabase URL (JWT issuer)',
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      audience: 'authenticated',
      issuer: `${supabaseUrl.replace(/\/$/, '')}/auth/v1`,
    }) as Record<string, unknown>;
  } catch {
    throw new UnauthorizedException('Invalid or expired token');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new UnauthorizedException('Token missing sub claim');
  }
  if (payload.role !== 'authenticated') {
    throw new UnauthorizedException('Token is not authenticated');
  }
  const principal = await principalValidator.validate(payload);
  const tenantId = principal.tenant_id;
  if (!tenantId) {
    throw new UnauthorizedException('User has no tenant association');
  }
  return { principal, tenantId, userId: payload.sub };
}
