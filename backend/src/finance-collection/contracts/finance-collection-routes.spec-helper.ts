/**
 * Test-only inventory of every feature-19 controller route, read from the
 * Nest decorator metadata of every *.controller.ts under
 * backend/src/finance-collection (found on disk, so a controller added by any
 * group is covered without editing this file). Used by the FR-001, FR-002 and
 * FR-003 contract specs.
 */
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { handlerRoute } from './finance-collection-operation-contract.guard';

export const FINANCE_COLLECTION_ROOT = path.resolve(__dirname, '..');

export interface FinanceRouteRecord {
  file: string;
  controller: Function;
  controllerName: string;
  handlerName: string;
  handler: Function;
  method: string;
  path: string;
  bodyType: Function | null;
  queryType: Function | null;
  paramType: Function | null;
  hasBodyArg: boolean;
  hasQueryArg: boolean;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

export function financeControllerFiles(): string[] {
  return walk(FINANCE_COLLECTION_ROOT)
    .filter((f) => f.endsWith('.controller.ts'))
    .sort();
}

export function financeSourceFiles(): string[] {
  return walk(FINANCE_COLLECTION_ROOT)
    .filter(
      (f) =>
        f.endsWith('.ts') &&
        !f.endsWith('.spec.ts') &&
        !f.includes('.spec-helper') &&
        !f.includes('.spec-harness') &&
        !f.includes(`${path.sep}contracts${path.sep}`),
    )
    .sort();
}

export function financeDtoFiles(): string[] {
  return walk(FINANCE_COLLECTION_ROOT)
    .filter((f) => f.endsWith('.dto.ts'))
    .sort();
}

function argType(
  args: Record<string, { index: number }> | undefined,
  kind: RouteParamtypes,
  paramTypes: Function[],
): { present: boolean; type: Function | null } {
  if (!args) return { present: false, type: null };
  const entry = Object.entries(args).find(
    ([key]) => key.split(':')[0] === String(kind),
  );
  if (!entry) return { present: false, type: null };
  const type = paramTypes[entry[1].index];
  const plain = !type || type === Object || type === String || type === Number;
  return { present: true, type: plain ? null : type };
}

export function financeRoutes(): FinanceRouteRecord[] {
  const records: FinanceRouteRecord[] = [];
  for (const file of financeControllerFiles()) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(file) as Record<string, unknown>;
    for (const exported of Object.values(mod)) {
      if (typeof exported !== 'function') continue;
      const controller = exported as Function;
      if (Reflect.getMetadata('path', controller) === undefined) continue;
      const proto = controller.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        if (name === 'constructor') continue;
        const handler = proto[name];
        if (typeof handler !== 'function') continue;
        const route = handlerRoute(controller, handler);
        if (!route) continue;
        const args = Reflect.getMetadata(
          ROUTE_ARGS_METADATA,
          controller,
          name,
        ) as Record<string, { index: number }> | undefined;
        const paramTypes =
          (Reflect.getMetadata('design:paramtypes', proto, name) as
            Function[] | undefined) ?? [];
        const body = argType(args, RouteParamtypes.BODY, paramTypes);
        const query = argType(args, RouteParamtypes.QUERY, paramTypes);
        const param = argType(args, RouteParamtypes.PARAM, paramTypes);
        records.push({
          file: path.relative(FINANCE_COLLECTION_ROOT, file),
          controller,
          controllerName: controller.name,
          handlerName: name,
          handler,
          method: route.method,
          path: route.path,
          bodyType: body.type,
          queryType: query.type,
          paramType: param.type,
          hasBodyArg: body.present,
          hasQueryArg: query.present,
        });
      }
    }
  }
  return records;
}

/** Every exported class of every feature-19 *.dto.ts file. */
export function financeDtoClasses(): Array<{
  file: string;
  name: string;
  cls: Function;
}> {
  const out: Array<{ file: string; name: string; cls: Function }> = [];
  for (const file of financeDtoFiles()) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(file) as Record<string, unknown>;
    for (const [name, value] of Object.entries(mod)) {
      if (
        typeof value === 'function' &&
        /^[A-Z]/.test(name) &&
        value.prototype
      ) {
        out.push({
          file: path.relative(FINANCE_COLLECTION_ROOT, file),
          name,
          cls: value as Function,
        });
      }
    }
  }
  return out;
}
