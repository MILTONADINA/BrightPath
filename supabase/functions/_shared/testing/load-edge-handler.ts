// Execute a real edge-function entrypoint inside `deno test`.
//
// WHY: the security-relevant control flow of an edge function lives in the
// closure passed to `serve(...)`. It is not exported, and importing the module
// directly would bind :8000. The historical workaround — read index.ts and
// assert it CONTAINS certain strings — proves only that a line exists. Deleting
// one keyword (`return` in front of a 429 Response) leaves every such assertion
// green while production falls through the guard (INV-VERIFY-024).
//
// HOW: the entrypoint's own source is loaded verbatim; only its IMPORT
// SPECIFIERS are rewritten — remote modules to the caller-supplied doubles,
// relative modules to absolute file URLs so they resolve from the temp
// directory. Nothing inside the function body is touched, so the module that
// runs is the module that ships. A specifier the caller did not map and that is
// not a local file fails loudly rather than reaching the network.

import {
  type EdgeHandler,
  takeCapturedServeHandler,
} from "./serve-capture.ts";

export type { EdgeHandler };

const IMPORT_SPECIFIER =
  /(\bfrom\s*|\bimport\s*)(["'])([^"'\n]+)\2/g;

export interface LoadedEdgeHandler {
  handler: EdgeHandler;
  /** Specifier -> what it was rewritten to, for assertions about the load. */
  rewrites: Record<string, string>;
  /** Temp module actually imported (kept for diagnostics). */
  moduleUrl: string;
}

function isRelative(specifier: string): boolean {
  return specifier.startsWith("./") || specifier.startsWith("../");
}

/**
 * Load `entrypoint` with its imports redirected, returning the handler it
 * passes to `serve`.
 *
 * `replacements` maps an exact import specifier (e.g. the std/http URL) to the
 * module to use instead; values may be file URLs or relative paths resolved
 * against `import.meta.url` of the CALLER via `new URL(...)` beforehand.
 */
export async function loadEdgeHandler(
  entrypoint: URL,
  replacements: Record<string, string>,
): Promise<LoadedEdgeHandler> {
  const source = await Deno.readTextFile(entrypoint);
  if (source.trim().length === 0) {
    throw new Error(`edge entrypoint ${entrypoint.href} is empty`);
  }

  const rewrites: Record<string, string> = {};
  const rewritten = source.replace(
    IMPORT_SPECIFIER,
    (_match, prefix: string, quote: string, specifier: string) => {
      let target: string;
      if (Object.hasOwn(replacements, specifier)) {
        target = replacements[specifier];
      } else if (isRelative(specifier)) {
        target = new URL(specifier, entrypoint).href;
      } else {
        throw new Error(
          `edge entrypoint ${entrypoint.href} imports ${specifier}, which the ` +
            `test did not map to a double — refusing to load it (a real ` +
            `network import would make this test depend on the internet)`,
        );
      }
      rewrites[specifier] = target;
      return `${prefix}${quote}${target}${quote}`;
    },
  );

  // INV-VERIFY-002: a rewrite pass that matched nothing means the parse broke,
  // which would silently load an entrypoint that still imports the real serve.
  if (Object.keys(rewrites).length === 0) {
    throw new Error(
      `no import specifiers were rewritten in ${entrypoint.href} — the loader ` +
        `is broken, not the subject`,
    );
  }

  const dir = await Deno.makeTempDir({ prefix: "edge-handler-" });
  const modulePath = `${dir}/entrypoint.ts`;
  await Deno.writeTextFile(modulePath, rewritten);
  const moduleUrl = `file://${modulePath}`;

  takeCapturedServeHandler(); // clear any stale capture before loading
  await import(moduleUrl);
  const handler = takeCapturedServeHandler();
  if (!handler) {
    throw new Error(
      `${entrypoint.href} did not call serve() at module scope — nothing to ` +
        `test (an \`if (import.meta.main)\` guard is false for this load)`,
    );
  }
  return { handler, rewrites, moduleUrl };
}
