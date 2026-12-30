/**
 * Feature 79 FR-015 - per-route request body cap, 413 before any domain logic.
 *
 * Decision O-79-6: 1 MB default for JSON (and urlencoded) bodies; each larger
 * cap is justified per route in ROUTE_BODY_CAP_OVERRIDES (the body-cap half of
 * the route inventory). The global `express.json({ limit: '10mb' })` stays as
 * the transport ceiling only. This middleware is mounted BEFORE that parser:
 * it parses the body itself under the route's cap, so an oversized body is
 * refused while streaming (Content-Length or chunked) and never reaches a
 * guard, pipe or handler. Multipart uploads are capped by their own multer
 * limits (multer-limits.ts) and are not parsed here.
 */
import * as express from 'express';
import { Logger } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ErrorCode } from '../errors/error-codes';
import { DomainException } from '../errors/domain.exception';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

export const DEFAULT_JSON_BODY_CAP_BYTES = 1024 * 1024;
/** Transport ceiling (app-setup.ts); no override may exceed it. */
export const TRANSPORT_BODY_CEILING_BYTES = 10 * 1024 * 1024;

export interface RouteBodyCap {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Anchored pattern on the path WITHOUT the query string. */
  path: RegExp;
  capBytes: number;
  /** Why this route needs more than the default (reviewed). */
  justification: string;
}

/**
 * Reviewed per-route overrides. Empty until a route proves (in the inventory)
 * that it needs more than 1 MB; adding an entry requires a justification.
 */
export const ROUTE_BODY_CAP_OVERRIDES: readonly RouteBodyCap[] = [];

/** Content types this middleware parses (multipart is left to multer). */
const PARSED_TYPES = [
  'application/json',
  'application/*+json',
  'application/x-www-form-urlencoded',
];

/** Resolve the cap for one request; invalid overrides fall back to default. */
export function resolveBodyCap(
  method: string,
  path: string,
  overrides: readonly RouteBodyCap[] = ROUTE_BODY_CAP_OVERRIDES,
): number {
  const match = overrides.find(
    (o) => o.method === method.toUpperCase() && o.path.test(path),
  );
  if (!match || !match.justification.trim()) return DEFAULT_JSON_BODY_CAP_BYTES;
  return Math.min(match.capBytes, TRANSPORT_BODY_CEILING_BYTES);
}

/** Build the middleware; parsers are cached per cap. */
export function createBodyCapMiddleware(
  overrides: readonly RouteBodyCap[] = ROUTE_BODY_CAP_OVERRIDES,
): express.RequestHandler {
  const logger = new Logger('BodyCap');
  // This middleware also serves standalone Express consumers. Delegate early
  // refusals to the canonical filter rather than hand-serializing an envelope
  // or depending on which downstream error layer a host happens to install.
  const filter = new HttpExceptionFilter();
  const parsers = new Map<number, express.RequestHandler[]>();
  const parsersFor = (cap: number) => {
    let p = parsers.get(cap);
    if (!p) {
      p = [
        express.json({
          limit: cap,
          type: ['application/json', 'application/*+json'],
        }),
        express.urlencoded({ extended: true, limit: cap }),
      ];
      parsers.set(cap, p);
    }
    return p;
  };
  return (req, res, next) => {
    if (!req.is(PARSED_TYPES)) return next();
    const cap = resolveBodyCap(req.method, req.path, overrides);
    const refuse = (code: ErrorCode, message: string) =>
      filter.catch(
        new DomainException(code, message),
        new ExecutionContextHost([req, res, next]),
      );
    const onError = (err?: unknown) => {
      const e = err as { type?: string; status?: number } | undefined;
      if (e && (e.type === 'entity.too.large' || e.status === 413)) {
        logger.warn(
          JSON.stringify({ event: SECURITY_CONTENT_SIGNALS.payloadTooLarge }),
        );
        return refuse(
          ErrorCode.SECURITY_PAYLOAD_TOO_LARGE,
          'The request body is larger than this operation allows',
        );
      }
      if (e?.status === 415) {
        return refuse(
          ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
          'The request body uses an unsupported media type or encoding',
        );
      }
      return next(err as Error | undefined);
    };
    // body-parser refuses a declared Content-Length over the cap before reading
    // and counts streamed bytes otherwise; it drains the request before the
    // error reaches onError, so the 413 is always delivered.
    const [json, urlencoded] = parsersFor(cap);
    // body-parser v2 skips a stream that is already consumed, so whichever
    // parser matches the content type reads it and the other passes through.
    json(req, res, (err?: unknown) => {
      if (err) return onError(err);
      urlencoded(req, res, onError);
    });
  };
}
