import * as express from 'express';

/** The route prefix whose body is kept as the exact wire bytes. */
export const COMM_PROVIDER_CALLBACK_PATH =
  '/api/v1/internal/communication/provider-callback';

/** Payload bound for one provider status envelope. */
export const COMM_PROVIDER_CALLBACK_MAX_BODY = '64kb';

/**
 * Lets the request continue only once its body has been read off, so that no
 * later parser (the global JSON parser, Nest's rawBody capture) can decode it:
 * they all skip a finished request.
 */
function continueWithoutBody(
  req: express.Request,
  next: express.NextFunction,
): void {
  req.body = undefined;
  if (req.complete) {
    next();
    return;
  }
  let done = false;
  const once = (): void => {
    if (done) return;
    done = true;
    next();
  };
  req.once('end', once);
  req.once('close', once);
  req.resume();
}

/**
 * features/feature-55 FR-002: the signature is verified over the raw bytes and
 * every verification failure "MUST NOT reveal which check failed".
 *
 * - `inflate: false`: a Content-Encoding is never decoded, so the verifier sees
 *   the bytes on the wire, not a decompressed rendering of them (an encoded
 *   body is refused like any other unverifiable one).
 * - A parser failure (oversized, unsupported encoding, aborted or truncated
 *   body) is not answered by the parser's own 413/415/400: the body is read off
 *   and discarded, and CommProviderCallbackService gives the request the same
 *   COMM_PROVIDER_CALLBACK_UNVERIFIED refusal as a wrong signature. Nothing has
 *   been parsed or read from the database at that point.
 */
export function commProviderCallbackRawParser(): express.RequestHandler {
  const parse = express.raw({
    type: () => true,
    limit: COMM_PROVIDER_CALLBACK_MAX_BODY,
    inflate: false,
  });
  return (req, res, next) =>
    parse(req, res, (err?: unknown) => {
      if (err) {
        continueWithoutBody(req, next);
        return;
      }
      next();
    });
}
