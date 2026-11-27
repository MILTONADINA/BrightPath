// Test double for `https://deno.land/std/http/server.ts`'s `serve`.
//
// An edge entrypoint that ends in `serve(async (req) => …)` keeps its whole
// decision pipeline inside an unexported closure. Reading that file as TEXT and
// asserting on the strings it contains catches a DELETED guard and misses a
// NEUTERED one (INV-VERIFY-024), and re-implementing the pipeline inside the
// test makes the assertions describe the copy (INV-VERIFY-023).
//
// `loadEdgeHandler` rewrites the entrypoint's `serve` import to this module, so
// importing the rewritten source hands the REAL closure back instead of binding
// a port. Nothing here starts a listener.

export type EdgeHandler = (req: Request) => Response | Promise<Response>;

let captured: EdgeHandler | null = null;

/** Stand-in for std/http `serve`: records the handler, binds nothing. */
export function serve(handler: EdgeHandler): void {
  captured = handler;
}

/** The handler from the most recent load; clears the slot so a failed load
 * cannot silently hand back the previous entrypoint's closure. */
export function takeCapturedServeHandler(): EdgeHandler | null {
  const handler = captured;
  captured = null;
  return handler;
}
