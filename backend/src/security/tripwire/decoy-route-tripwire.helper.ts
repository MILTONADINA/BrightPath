/**
 * ADR-013 (delegated decision, not owner-signed) — decoy-route tripwire.
 *
 * Off by default. Only `BRIGHTPATH_TRIPWIRES_ENABLED=true` mounts it; any
 * other value, or none, mounts nothing and changes no behaviour.
 *
 * When mounted it is an observer, not a route: it reads only the request
 * method and path, records one catalogued `tripwire_hit_total` signal for an
 * exact decoy path (see decoy-route.catalogue.ts) and always calls `next()`.
 * No decoy is a mounted handler, so the request continues to the very same
 * not-found handler as any unregistered path. A caller cannot tell a decoy
 * from any other unknown path, in either the ordinary or the
 * release-restricted runtime, because the answer is produced by the same
 * code. The signal carries the decoy class and a method class only: no
 * address, header, query, body, path text or identifier.
 *
 * The signal is the alert path that exists today (structured log line plus
 * the bounded in-instance aggregate of ProductionSignalService). A durable,
 * tamper-evident audit record and delivery to the operator's alert receiver
 * need a migration or a hosted receiver and are next steps in ADR-013.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { decoyClassFor } from './decoy-route.catalogue';

export const TRIPWIRES_ENV = 'BRIGHTPATH_TRIPWIRES_ENABLED';
export const TRIPWIRE_SIGNAL = 'tripwire_hit_total';
export const TRIPWIRE_METHOD_CLASSES = ['GET', 'HEAD', 'POST', 'other'];

export type TripwireRecorder = (
  name: string,
  labels: Record<string, string>,
) => unknown;

/** Only the exact string `true` enables the tripwire. */
export function tripwiresEnabled(
  env: Readonly<Record<string, string | undefined>>,
): boolean {
  return env[TRIPWIRES_ENV] === 'true';
}

function methodClass(method: unknown): string {
  return method === 'GET' || method === 'HEAD' || method === 'POST'
    ? method
    : 'other';
}

/**
 * Observer middleware. A recorder failure never changes the answer: the hit
 * is lost (and logged as lost), the request still falls through.
 */
export function decoyRouteTripwire(
  record: TripwireRecorder,
  logger: Pick<Logger, 'warn'> = new Logger('DecoyRouteTripwire'),
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const decoyClass = decoyClassFor(req.path);
    if (decoyClass !== null) {
      try {
        record(TRIPWIRE_SIGNAL, {
          decoy_class: decoyClass,
          method: methodClass(req.method),
        });
      } catch {
        logger.warn(`tripwire_record_failed decoy_class=${decoyClass}`);
      }
    }
    next();
  };
}

/**
 * Mounts the tripwire on the app when the flag is on. Returns whether it was
 * mounted. When the flag is on but no signal service can be resolved, the
 * tripwire is not mounted and a warning says so (the app still boots).
 */
export function mountDecoyRouteTripwire(
  app: Pick<INestApplication, 'use' | 'get'>,
  env: Readonly<Record<string, string | undefined>>,
  logger: Pick<Logger, 'warn' | 'log'> = new Logger('DecoyRouteTripwire'),
): boolean {
  if (!tripwiresEnabled(env)) return false;
  let signals: ProductionSignalService;
  try {
    signals = app.get(ProductionSignalService, { strict: false });
  } catch {
    logger.warn('tripwire_not_mounted reason=signal_service_unavailable');
    return false;
  }
  app.use(
    decoyRouteTripwire((name, labels) => signals.record(name, labels), logger),
  );
  logger.log('tripwire_mounted');
  return true;
}
