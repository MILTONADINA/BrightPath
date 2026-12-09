import * as express from 'express';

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
  // HTTP framing complete does not mean the readable stream was consumed.
  // Drain before yielding, or a later JSON parser can inflate refused bytes.
  if (req.readableEnded) {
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
 * features/feature-55 FR-002: a provider callback signature is verified over the
 * raw bytes and every verification failure "MUST NOT reveal which check failed".
 * One parser for every signed provider callback prefix:
 *
 * - `inflate: false`: a Content-Encoding is never decoded, so the verifier sees
 *   the bytes on the wire, not a decompressed rendering of them (an encoded body
 *   is refused like any other unverifiable one).
 * - A parser failure (oversized, unsupported encoding, aborted or truncated
 *   body) is not answered by the parser's own 413/415/400: the body is read off
 *   and discarded, and the verifying service gives the request the same refusal
 *   as a wrong signature. Nothing has been parsed or read from the database.
 */
export function providerCallbackRawParser(
  limit: number | string,
): express.RequestHandler {
  const parse = express.raw({ type: () => true, limit, inflate: false });
  return (req, res, next) =>
    parse(req, res, (err?: unknown) => {
      if (err) {
        continueWithoutBody(req, next);
        return;
      }
      next();
    });
}
