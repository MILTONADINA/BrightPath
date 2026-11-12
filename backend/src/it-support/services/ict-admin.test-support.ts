import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { IctGrantRow, IctGrantSource } from '../../common/capabilities/ict-support.capabilities';
import type { IctAdminCapability, IctAdminScope } from './ict-admin-capability.guard';

/** Test support for the feature 20 service / integration-change specs. */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
export const S1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
export const S2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
export const ADMIN_A = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
export const ADMIN_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
export const OWNER = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';

export function scopeFor(
  capability: IctAdminCapability,
  actorId = ADMIN_A,
  organizationIds: string[] = [S1],
  tenantId = TENANT,
): IctAdminScope {
  return { tenantId, actorId, capability, organizationIds };
}

export function grantSource(rows: IctGrantRow[]): IctGrantSource {
  return { listGrants: async () => rows };
}

export function httpContext(
  controller: abstract new (...args: never[]) => unknown,
  handlerName: string,
  request: Record<string, unknown>,
): ExecutionContext {
  const handler = (controller.prototype as Record<string, unknown>)[handlerName];
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

export const reflector = () => new Reflector();

export function validationErrors(
  dtoClass: new () => object,
  body: Record<string, unknown>,
): string[] {
  const instance = plainToInstance(dtoClass, body);
  const errors = validateSync(instance, { whitelist: true, forbidNonWhitelisted: true });
  const flat: string[] = [];
  const walk = (list: typeof errors, prefix = '') => {
    for (const e of list) {
      if (e.constraints) flat.push(`${prefix}${e.property}`);
      if (e.children?.length) walk(e.children, `${prefix}${e.property}.`);
    }
  };
  walk(errors);
  return flat;
}

/** Rejects with the DomainException code, or 'no-error'. */
export async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'no-error';
  } catch (error) {
    const e = error as { code?: string; getResponse?: () => unknown };
    if (e.code) return e.code;
    const body = e.getResponse?.() as { code?: string } | undefined;
    return body?.code ?? String(error);
  }
}

export function syncCodeOf(fn: () => unknown): string {
  try {
    fn();
    return 'no-error';
  } catch (error) {
    const e = error as { code?: string; getResponse?: () => unknown };
    if (e.code) return e.code;
    const body = e.getResponse?.() as { code?: string } | undefined;
    return body?.code ?? String(error);
  }
}
