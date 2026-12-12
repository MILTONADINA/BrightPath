/**
 * ADR-007 section 7 (INV-AUTHZ-043): who writes the response bytes.
 *
 * Nest stores `@Res()`/`@Next()` in ROUTE_ARGS_METADATA and, for
 * `@Res({ passthrough: true })`, a separate per-method
 * RESPONSE_PASSTHROUGH_METADATA flag (@nestjs/common 11). Nest itself treats a
 * handler as response-handled only when a RESPONSE/NEXT argument exists and
 * the flag is absent (router-execution-context isResponseHandled). We mirror
 * that and are stricter: any NEXT argument is handler-owned, and the flag
 * counts only when it is exactly `true`.
 *
 *  - FRAMEWORK: no RESPONSE/NEXT argument; Nest serializes the return value.
 *  - PASSTHROUGH: `@Res({ passthrough: true })` only; Nest still serializes
 *    the return value, so the fence interceptor receives and bounds it. The
 *    handler may set headers and cookies, never emit body bytes.
 *  - HANDLER_OWNED: `@Res()` without passthrough, or any `@Next()`. The
 *    handler writes the response itself; no fence can run first. Always denied.
 */
import {
  RESPONSE_PASSTHROUGH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';

export type ResponseOwnership = 'FRAMEWORK' | 'PASSTHROUGH' | 'HANDLER_OWNED';

export function responseOwnership(
  controller: object | undefined,
  handler: { readonly name: string } | undefined,
): ResponseOwnership {
  if (!controller || !handler) return 'FRAMEWORK';
  const args = (Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    controller,
    handler.name,
  ) ?? {}) as Record<string, unknown>;
  const types = Object.keys(args).map((k) => Number(k.split(':')[0]));
  if (types.includes(RouteParamtypes.NEXT)) return 'HANDLER_OWNED';
  if (!types.includes(RouteParamtypes.RESPONSE)) return 'FRAMEWORK';
  const flag: unknown = Reflect.getMetadata(
    RESPONSE_PASSTHROUGH_METADATA,
    controller,
    handler.name,
  );
  return flag === true ? 'PASSTHROUGH' : 'HANDLER_OWNED';
}

/** True only for output the handler owns; a passthrough handler is framework-serialized. */
export function usesRawResponse(
  controller: object | undefined,
  handler: { readonly name: string } | undefined,
): boolean {
  return responseOwnership(controller, handler) === 'HANDLER_OWNED';
}

/** Methods that emit status line, header block or body bytes to the client. */
const EMITTING = [
  'write',
  'end',
  'writeHead',
  'flushHeaders',
  'writeContinue',
  'writeProcessing',
  'writeEarlyHints',
] as const;

export interface PassthroughGuard {
  /** True once any emitting call was attempted, even if the handler swallowed the refusal. */
  violated(): boolean;
  /** Lift the guard so the framework can serialize the admitted, bounded result. */
  lift(): void;
}

/**
 * Pre-first-byte enforcement for a passthrough handler. Header and cookie
 * setters stay available; every call that could emit bytes is refused through
 * `refuse` and recorded, so a handler that catches the refusal is still denied.
 * Raw-socket access is outside this guard: handlers are first-party reviewed
 * and the static gate never sees a write at all.
 */
export function guardPassthroughResponse(
  response: unknown,
  refuse: () => never,
): PassthroughGuard {
  let attempted = false;
  const target = (
    typeof response === 'object' && response !== null ? response : {}
  ) as Record<string, unknown>;
  const saved = new Map<string, PropertyDescriptor | undefined>();
  for (const name of EMITTING) {
    saved.set(name, Object.getOwnPropertyDescriptor(target, name));
    Object.defineProperty(target, name, {
      configurable: true,
      writable: true,
      value: (): never => {
        attempted = true;
        return refuse();
      },
    });
  }
  return {
    violated: () => attempted,
    lift: () => {
      for (const [name, descriptor] of saved) {
        if (descriptor) Object.defineProperty(target, name, descriptor);
        else Reflect.deleteProperty(target, name);
      }
    },
  };
}

/** The declared positive byte bound of an admission, or a denial before any byte. */
export function assertDeclaredBound(
  admission: { stream_bound: { max_bytes: number } | null },
  deny: (reason: string) => never,
): { max_bytes: number } {
  const bound = admission.stream_bound;
  if (!bound || !Number.isSafeInteger(bound.max_bytes) || bound.max_bytes <= 0)
    return deny('RESPONSE_UNBOUNDED');
  return bound;
}

/**
 * A passthrough handler stages headers (BFF login/refresh stage the session
 * cookie in issueSession()) before the fence encodes and bounds the body. When
 * the fence or the handler then refuses, the staged Set-Cookie must not ride
 * out on the error response: a refused login or refresh delivers no session.
 * No-op once the header block is on the wire (nothing can be withdrawn then).
 */
export function discardStagedCookies(response: unknown): void {
  if (typeof response !== 'object' || response === null) return;
  if (responseStarted(response)) return;
  const r = response as { removeHeader?: unknown };
  if (typeof r.removeHeader === 'function')
    (r.removeHeader as (name: string) => void).call(response, 'Set-Cookie');
}

/** True when any status line, header block or body byte has already been emitted. */
export function responseStarted(response: unknown): boolean {
  if (typeof response !== 'object' || response === null) return false;
  const r = response as { headersSent?: unknown; writableEnded?: unknown };
  return r.headersSent === true || r.writableEnded === true;
}
