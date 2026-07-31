import { corsHeaders } from "./cors.ts";

/**
 * Fail closed when an obsolete edge endpoint cannot uphold the transaction or
 * authorization guarantees of its canonical NestJS replacement.
 */
export function retiredEdgeResponse(
  req: Request,
  replacement: string,
): Response {
  return new Response(
    JSON.stringify({
      error: "This legacy edge endpoint has been retired",
      code: "EDGE_ENDPOINT_RETIRED",
      replacement,
    }),
    {
      status: 410,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
}
