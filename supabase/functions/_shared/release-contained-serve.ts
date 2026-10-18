import {
  type Handler,
  serve as stdServe,
  type ServeInit,
} from "https://deno.land/std@0.220.0/http/server.ts";

/**
 * Temporary no-profile containment for every independently served Edge Function.
 *
 * ADR-007 is still Proposed and BrightPath has no approved release profile.
 * Hosted Supabase Functions must therefore refuse the request before their
 * handler can run CORS, authentication, body parsing, database work, or provider
 * effects. The Supabase platform provisions SUPABASE_URL in both local and
 * hosted runtimes; only a literal loopback URL identifies the permitted local
 * development/test case. There is deliberately no environment flag that can
 * enable a hosted business endpoint.
 */

export const EDGE_RELEASE_AUTHORITY_UNAVAILABLE =
  "EDGE_RELEASE_AUTHORITY_UNAVAILABLE";

export type EdgeHandler<TConnection = unknown> = (
  request: Request,
  connection: TConnection,
) => Response | Promise<Response>;

export type SupabaseUrlReader = () => string | undefined;

type RawServe = (
  handler: Handler,
  options?: ServeInit,
) => Promise<void>;

function provisionedSupabaseUrl(): string | undefined {
  try {
    return Deno.env.get("SUPABASE_URL");
  } catch {
    // Missing environment permission is indistinguishable from missing release
    // context here: neither may make a business handler executable.
    return undefined;
  }
}

/** True only for an uncredentialed HTTP(S) URL whose host is literal loopback. */
export function isLoopbackSupabaseUrl(candidate: string | undefined): boolean {
  if (!candidate || candidate !== candidate.trim()) return false;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;

  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname === "[::1]") return true;

  // WHATWG URL parsing canonicalizes alternate IPv4 spellings first, so this
  // accepts only the actual 127/8 loopback range, never a look-alike DNS name.
  return /^127(?:\.\d{1,3}){3}$/.test(hostname);
}

function unavailableResponse(): Response {
  return new Response(
    JSON.stringify({
      statusCode: 503,
      error: "Service Unavailable",
      code: EDGE_RELEASE_AUTHORITY_UNAVAILABLE,
      message:
        "This BrightPath Edge release is not authorized to serve traffic.",
    }),
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
      },
    },
  );
}

export function releaseContainedHandler<TConnection>(
  delegate: EdgeHandler<TConnection>,
  readSupabaseUrl: SupabaseUrlReader = provisionedSupabaseUrl,
): EdgeHandler<TConnection> {
  return (request, connection) => {
    let supabaseUrl: string | undefined;
    try {
      supabaseUrl = readSupabaseUrl();
    } catch {
      return unavailableResponse();
    }
    if (!isLoopbackSupabaseUrl(supabaseUrl)) {
      return unavailableResponse();
    }
    return delegate(request, connection);
  };
}

/**
 * Factory is exported so tests can replace the listener without copying the
 * production decision path. Every function entrypoint imports the resulting
 * `serve` symbol instead of importing std/http directly.
 */
export function createReleaseContainedServe(
  rawServe: RawServe,
  readSupabaseUrl: SupabaseUrlReader = provisionedSupabaseUrl,
) {
  return function serve<TConnection>(
    handler: EdgeHandler<TConnection>,
    options?: ServeInit,
  ): Promise<void> {
    return rawServe(
      releaseContainedHandler(handler, readSupabaseUrl) as Handler,
      options,
    );
  };
}

export const serve = createReleaseContainedServe(stdServe);
