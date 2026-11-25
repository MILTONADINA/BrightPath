import type { ExecutionContext } from '@nestjs/common';

/** A controller class (Nest route metadata lives on it and its prototype). */
export type LegacyRouteController = new (...args: never[]) => unknown;
/** A controller method (Nest route metadata lives on the function). */
export type LegacyRouteHandler = (...args: never[]) => unknown;

/**
 * Minimal real ExecutionContext over the controller class and handler
 * function, so a guard reads Nest's own route metadata (never a request
 * field). Spec helper only: it is excluded from the build and coverage.
 */
export class LegacyRouteContext implements ExecutionContext {
  constructor(
    private readonly cls: LegacyRouteController,
    private readonly handler: LegacyRouteHandler,
  ) {}

  getClass<T = unknown>(): T {
    return this.cls as T;
  }

  getHandler(): LegacyRouteHandler {
    return this.handler;
  }

  getArgs<T extends Array<unknown> = unknown[]>(): T {
    return [{}] as T;
  }

  getArgByIndex<T = unknown>(index: number): T {
    return (index === 0 ? {} : undefined) as T;
  }

  switchToRpc(): never {
    throw new Error('not an RPC context');
  }

  switchToHttp(): never {
    throw new Error('not an HTTP context');
  }

  switchToWs(): never {
    throw new Error('not a WebSocket context');
  }

  getType<T extends string = string>(): T {
    return 'http' as T;
  }
}
