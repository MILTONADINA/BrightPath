/**
 * Route-guard release-decision harness shared by the INV-AUTHZ-190 and
 * INV-AUTHZ-191 class tests. Every class- and method-level guard of a compiled
 * AppModule route runs for real, except the closed NOT_RELEASE_GATES list; a
 * dependency touched before the release decision fails the caller.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../../common/testing/app-module-routes.spec-helper';
import { RELEASE_ADMISSION_SET } from '../release-admission-set.provider';
import { RELEASE_AUTHORITY_ADMISSION } from '../release-authority-gate.helper';
import { EMPTY_RELEASE_ADMISSION } from '../staging-boot-policy.loader';

/** Not release admission: authentication, capability/scope, step-up and abuse budgets. */
export const NOT_RELEASE_GATES = new Set([
  'SupabaseGuard',
  'RecentReauthGuard',
  'SchoolCapabilityGuard',
  'RolesGuard',
  'LocalePolicyCapabilityGuard',
  'FinanceCollectionCapabilityGuard',
  'EnrollmentWriteScopeGuard',
  'AbuseBudgetGuard',
  'PasswordLoginBudgetGuard',
]);

export const RELEASE_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

/** A dependency the release decision must never need. */
const UNUSED = new Proxy(
  {},
  {
    get(_target, property) {
      if (property === 'then') return undefined;
      throw new Error(`INV-AUTHZ-190 sentinel: dependency.${String(property)}`);
    },
  },
);

type GuardClass = new (...args: unknown[]) => {
  canActivate(context: unknown): unknown;
};

function construct(guard: unknown): {
  canActivate(context: unknown): unknown;
} {
  if (typeof guard !== 'function')
    return guard as { canActivate(c: unknown): unknown };
  const types = (Reflect.getMetadata('design:paramtypes', guard) ??
    []) as unknown[];
  const declared = (Reflect.getMetadata('self:paramtypes', guard) ?? []) as {
    index: number;
    param: unknown;
  }[];
  const args = types.map((type, index) => {
    const token = declared.find((d) => d.index === index)?.param ?? type;
    if (token === Reflector) return new Reflector();
    if (token === RELEASE_ADMISSION_SET) return EMPTY_RELEASE_ADMISSION;
    return UNUSED;
  });
  return new (guard as GuardClass)(...args);
}

export function guardName(guard: unknown): string {
  return typeof guard === 'function'
    ? guard.name
    : (guard as object).constructor.name;
}

/** The release refusal code a route's non-allowlisted guards raise, or null. */
export async function releaseRefusal(
  route: CompiledRoute,
  admitted: boolean,
): Promise<string | null> {
  const binding = route.binding;
  const method = binding.slice(0, binding.indexOf(' '));
  const req: Record<string, unknown> = {
    method,
    headers: { 'idempotency-key': 'inv-authz-190-class' },
    body: {},
    params: {},
  };
  if (admitted)
    req[RELEASE_AUTHORITY_ADMISSION] = {
      target_key: 'inv-authz-190',
      manifest_digest: null,
      generation: 1n,
      operation_id: `backend:${binding}`,
      stream_bound: null,
    };
  for (const guard of routeGuards(route)) {
    if (NOT_RELEASE_GATES.has(guardName(guard))) continue;
    try {
      await construct(guard).canActivate(routeContext(route, req));
    } catch (error) {
      if (error instanceof Error && error.message.includes('sentinel'))
        throw new Error(
          `${guardName(guard)} on ${binding} reached a dependency before its release decision`,
        );
      const body =
        error instanceof HttpException ? error.getResponse() : undefined;
      const code =
        typeof body === 'object' && body !== null && 'code' in body
          ? String(body.code)
          : '';
      if (RELEASE_CODES.has(code)) return `${guardName(guard)}:${code}`;
      // Any other refusal (403 no principal, validation) is past this guard's
      // release decision; the remaining guards still run.
    }
  }
  return null;
}
