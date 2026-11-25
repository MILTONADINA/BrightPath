/**
 * LB-06-F15 / RELEASE-AUTH-AC-001 (ADR-007 section 3, build half).
 *
 * The release artifact must be measured from the BUILT backend, never from the
 * development inventory or a hand-maintained class list. This module reads the
 * compiled `@Module()` graph AppModule actually declares: a dynamic
 * registration (`SomeModule.forRoot()`) contributes the controllers of the
 * class it names plus its own overlay, and `forwardRef` wiring is unwrapped, so
 * a controller added to any reachable module appears here without an edit.
 *
 * Reading the graph must not boot the application. `@nestjs/config`'s
 * `forRoot()` is neutralised before AppModule is loaded: it otherwise reads a
 * local `.env` file and validates secrets (`validateAppEnv`) during module
 * evaluation. Neutralising it means the artifact reads no secret and no
 * environment file; wiring that legitimately depends on `process.env`
 * (feature flags, release-restricted runtime) still follows the environment the
 * build actually runs in.
 */
import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import type { ExecutableRegistration } from '../release-catalogue/adr007-executable-registration.helper';

/** A class as the Nest module graph declares it (`metatype`). */
export interface ApplicationClass {
  readonly prototype: object;
  readonly name: string;
}

export interface ModuleGraph {
  /** Controller classes declared by every reachable module, in graph order. */
  readonly controllers: readonly ApplicationClass[];
  /** Provider entries (classes and `{ provide, useClass }` objects). */
  readonly providers: readonly unknown[];
}

const MODULE_KEYS = {
  imports: 'imports',
  controllers: 'controllers',
  providers: 'providers',
} as const;

/**
 * In-process handler metadata published by the Nest scheduler and event
 * adapters. Neither `@nestjs/schedule` nor `@nestjs/event-emitter` is a
 * dependency of this backend (durable jobs are drained by the catalogued
 * `job:` HTTP operation), so a correct build discovers no such registration;
 * the scan is metadata-driven so a newly installed adapter is measured instead
 * of being silently missed.
 */
const NON_HTTP_HANDLER_METADATA = [
  { key: 'SCHEDULE_CRON_OPTIONS', kind: 'cron' },
  { key: 'EVENT_LISTENER_METADATA', kind: 'event' },
] as const;

/**
 * Stop `@nestjs/config` from reading an environment file or validating secrets
 * while the module graph is loaded. The replacement registration is a plain
 * dynamic module with no providers, so nothing can resolve `ConfigService`
 * through it; this artifact never instantiates providers.
 */
export function neutralizeEnvValidation(): void {
  Reflect.set(ConfigModule, 'forRoot', () => ({
    module: ConfigModule,
    global: true,
    providers: [],
    exports: [],
  }));
}

function isApplicationClass(value: unknown): value is ApplicationClass {
  if (typeof value !== 'function') return false;
  const prototype: unknown = Reflect.get(value, 'prototype');
  const name: unknown = Reflect.get(value, 'name');
  return (
    typeof prototype === 'object' &&
    prototype !== null &&
    typeof name === 'string'
  );
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function metadataList(target: object, key: string): unknown[] {
  const value: unknown = Reflect.getMetadata(key, target);
  return Array.isArray(value) ? value : [];
}

/** Provider entries that name an executable class (`useClass` included). */
function providerClasses(entries: readonly unknown[]): ApplicationClass[] {
  const classes: ApplicationClass[] = [];
  for (const entry of entries) {
    if (isApplicationClass(entry)) {
      classes.push(entry);
      continue;
    }
    const useClass: unknown =
      entry && typeof entry === 'object'
        ? Reflect.get(entry, 'useClass')
        : null;
    if (isApplicationClass(useClass)) classes.push(useClass);
  }
  return classes;
}

function controllerClasses(entries: readonly unknown[]): ApplicationClass[] {
  return entries.filter(isApplicationClass);
}

/**
 * Walk `imports` from the root module, collecting declared controllers and
 * providers. Each module class is visited once, so a shared import cannot
 * double-count its controllers; a controller declared by two different modules
 * is kept twice, because Nest registers it twice.
 */
export function readModuleGraph(rootModule: unknown): ModuleGraph {
  const controllers: ApplicationClass[] = [];
  const providers: unknown[] = [];
  const visited = new Set<unknown>();

  const visit = (entry: unknown): void => {
    if (isApplicationClass(entry)) {
      if (visited.has(entry)) return;
      visited.add(entry);
      controllers.push(
        ...controllerClasses(metadataList(entry, MODULE_KEYS.controllers)),
      );
      providers.push(...metadataList(entry, MODULE_KEYS.providers));
      for (const nested of metadataList(entry, MODULE_KEYS.imports))
        visit(nested);
      return;
    }
    if (!entry || typeof entry !== 'object') return;

    const forwardRef: unknown = Reflect.get(entry, 'forwardRef');
    if (typeof forwardRef === 'function') {
      visit(Reflect.apply(forwardRef, undefined, []));
      return;
    }

    const definedModule: unknown = Reflect.get(entry, 'module');
    const overlayControllers: unknown = Reflect.get(entry, 'controllers');
    const overlayProviders: unknown = Reflect.get(entry, 'providers');
    // A dynamic registration overlays its declaring class's static metadata.
    const declared =
      isApplicationClass(definedModule) && !visited.has(definedModule)
        ? definedModule
        : null;
    if (declared) visited.add(declared);
    controllers.push(
      ...controllerClasses(
        isUnknownArray(overlayControllers)
          ? overlayControllers
          : declared
            ? metadataList(declared, MODULE_KEYS.controllers)
            : [],
      ),
    );
    providers.push(
      ...(isUnknownArray(overlayProviders)
        ? overlayProviders
        : declared
          ? metadataList(declared, MODULE_KEYS.providers)
          : []),
    );
    const dynamicImports: unknown = Reflect.get(entry, 'imports');
    for (const nested of [
      ...(declared ? metadataList(declared, MODULE_KEYS.imports) : []),
      ...(isUnknownArray(dynamicImports) ? dynamicImports : []),
    ]) {
      visit(nested);
    }
  };

  visit(rootModule);
  return { controllers, providers };
}

function registrationName(
  options: unknown,
  provider: ApplicationClass,
  method: string,
): string {
  const candidate: unknown =
    options && typeof options === 'object'
      ? (Reflect.get(options, 'name') ?? Reflect.get(options, 'event'))
      : null;
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : `${provider.name}.${method}`;
}

/**
 * Non-HTTP executable registrations the compiled graph declares, in the shape
 * `adr007-executable-registration.helper` extracts. `target` is an
 * unconstructed instance: the gate only requires the method to exist on the
 * executable class, and constructing a provider would connect to infrastructure
 * this build step must not touch.
 */
export function discoverExecutableRegistrations(
  providers: readonly unknown[],
): ExecutableRegistration[] {
  const registrations: ExecutableRegistration[] = [];
  for (const provider of new Set(providerClasses(providers))) {
    for (const method of Object.getOwnPropertyNames(provider.prototype)) {
      // Read the descriptor, never the property: a prototype getter would run.
      const descriptor = Object.getOwnPropertyDescriptor(
        provider.prototype,
        method,
      );
      const handler: unknown = descriptor?.value;
      if (typeof handler !== 'function') continue;
      for (const { key, kind } of NON_HTTP_HANDLER_METADATA) {
        const options: unknown = Reflect.getMetadata(key, handler);
        if (options === undefined) continue;
        registrations.push({
          kind,
          name: registrationName(options, provider, method),
          target: Object.create(provider.prototype) as object,
          method,
        });
      }
    }
  }
  return registrations;
}
