import type { NextFunction, Request, Response } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

/**
 * O-53-4 (feature 53, DECIDED) and ADR-007 §3 (LB-06-F15): what a path that
 * matches no mounted handler answers in a release-restricted runtime.
 *
 * The build removes every operation the release allowlist does not name
 * (adr007-release-exclusion.helper.ts deletes its route metadata), so such an
 * operation is "not compiled, not registered" (ADR-007) and the router cannot
 * tell it apart from a path that never existed in any build. Both are
 * unregistered routes, for which O-53-4 emits the one registered
 * `404 RELEASE.OPERATION.DISABLED` (non-disclosing, no details), the same
 * error member the feature-39 ReleaseOperationGuard gives a compiled handler
 * that is not a typed catalogue entry.
 *
 * Refusal only: it runs where Nest's router already found no handler, reads
 * nothing from the request (no header, cookie, query, body or principal), and
 * runs no guard, pipe, interceptor or handler. Outside a release-restricted
 * runtime Nest's own not-found handler is unchanged. A NotFoundException a
 * mounted handler throws (entity-level not-found, O-53-4) never passes here.
 */
export function unregisteredRouteRefusal(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available.',
  );
}

type RouterNotFound = (
  req: Request,
  res: Response,
  next: NextFunction,
) => unknown;

interface NotFoundHost {
  setNotFoundHandler?: (handler: RouterNotFound, prefix?: string) => unknown;
}

/**
 * Wraps the HTTP adapter's not-found registration. Call before `init()`:
 * Nest registers its not-found handler, then its exception layer, during
 * init, so the refusal passed to `next` reaches the global exception filter.
 */
export function answerUnregisteredRoutesAsDisabled(app: {
  getHttpAdapter?: () => NotFoundHost | undefined;
}): void {
  const adapter = app.getHttpAdapter?.();
  const register = adapter?.setNotFoundHandler;
  if (!adapter || typeof register !== 'function') return;
  adapter.setNotFoundHandler = (handler, prefix) =>
    register.call(
      adapter,
      (req: Request, res: Response, next: NextFunction) =>
        isReleaseRestrictedRuntime(process.env)
          ? next(unregisteredRouteRefusal())
          : handler(req, res, next),
      prefix,
    );
}
