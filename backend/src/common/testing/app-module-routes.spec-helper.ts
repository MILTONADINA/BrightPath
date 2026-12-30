import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { discoverReleaseControllers } from '../../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../../release-catalogue/release-catalogue-binding.helper';

/**
 * Preflight G3.3 / G5.5: every compiled HTTP route of the REAL AppModule graph
 * (controllers reached through its imports, dynamic modules and forwardRefs),
 * keyed by the exact catalogue binding `METHOD /api/v1/<path>`. Pure
 * reflection: no Nest application, no provider, no database.
 */
export interface CompiledRoute {
  readonly binding: string;
  readonly controller: abstract new (...args: never[]) => unknown;
  readonly handler: (...args: unknown[]) => unknown;
}

type Ctor = abstract new (...args: never[]) => unknown;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? (value as unknown[]) : [];
}

function walkModules(
  start: unknown,
  seen: Set<unknown>,
  controllers: Set<unknown>,
): void {
  let mod = start;
  if (!mod) return;
  if (isRecord(mod) && typeof mod.forwardRef === 'function')
    mod = (mod.forwardRef as () => unknown)();
  if (isRecord(mod) && mod.module) {
    asList(mod.controllers).forEach((c) => controllers.add(c));
    asList(mod.imports).forEach((m) => walkModules(m, seen, controllers));
    mod = mod.module;
  }
  if (seen.has(mod) || (typeof mod !== 'function' && !isRecord(mod))) return;
  seen.add(mod);
  asList(Reflect.getMetadata('controllers', mod)).forEach((c) =>
    controllers.add(c),
  );
  asList(Reflect.getMetadata('imports', mod)).forEach((m) =>
    walkModules(m, seen, controllers),
  );
}

/**
 * The AppModule class, loaded with ConfigModule.forRoot neutralised (no env
 * read). `fullSurface` loads it the way the offline OpenAPI export does
 * (SWAGGER_EXPORT=true), which also registers the env-switched BFF web-session
 * and ceremony controllers, so the graph is the widest one any runtime builds.
 */
export function loadAppModule(options: { fullSurface?: boolean } = {}): object {
  const previous = process.env.SWAGGER_EXPORT;
  if (options.fullSurface) process.env.SWAGGER_EXPORT = 'true';
  const forRoot = jest
    .spyOn(ConfigModule, 'forRoot')
    .mockReturnValue(Promise.resolve({ module: ConfigModule }));
  try {
    const { AppModule } =
      jest.requireActual<typeof import('../../app.module')>('../../app.module');
    return AppModule;
  } finally {
    forRoot.mockRestore();
    if (previous === undefined) delete process.env.SWAGGER_EXPORT;
    else process.env.SWAGGER_EXPORT = previous;
  }
}

/** The global APP_GUARD classes of AppModule, in registration order. */
export function appGuardsOf(appModule: object): unknown[] {
  return asList(Reflect.getMetadata('providers', appModule))
    .filter((p) => isRecord(p) && p.provide === APP_GUARD)
    .map((p) => (p as Record<string, unknown>).useClass);
}

/** Every compiled HTTP route of the module graph, sorted by binding. */
export function compiledRoutesOf(appModule: object): CompiledRoute[] {
  const controllers = new Set<unknown>();
  walkModules(appModule, new Set(), controllers);
  const out: CompiledRoute[] = [];
  const classes = [...controllers].filter(
    (c): c is Ctor => typeof c === 'function',
  );
  for (const d of discoverReleaseControllers(classes)) {
    for (const handler of d.handlers) {
      for (const binding of handlerBindings(d.metatype, handler)) {
        out.push({
          binding,
          controller: d.metatype as Ctor,
          handler: handler as (...args: unknown[]) => unknown,
        });
      }
    }
  }
  return out.sort(
    (a, b) =>
      a.binding.localeCompare(b.binding) ||
      a.controller.name.localeCompare(b.controller.name),
  );
}

/** Class-level then method-level `@UseGuards` of one route. */
export function routeGuards(route: CompiledRoute): unknown[] {
  return [
    ...asList(Reflect.getMetadata(GUARDS_METADATA, route.controller)),
    ...asList(Reflect.getMetadata(GUARDS_METADATA, route.handler)),
  ];
}

/** An HTTP ExecutionContext for one route whose matched path is the binding's. */
export function routeContext(
  route: CompiledRoute,
  req: Record<string, unknown> = {},
): ExecutionContext {
  const path = route.binding.slice(route.binding.indexOf(' ') + 1);
  // The caller's object itself, so what a guard attaches stays observable.
  const request = Object.assign(req, { route: { path } });
  const http = { getRequest: () => request, getResponse: () => ({}) };
  return Object.assign(Object.create(null) as ExecutionContext, {
    getType: () => 'http',
    getHandler: () => route.handler,
    getClass: () => route.controller,
    switchToHttp: () => http,
  });
}
