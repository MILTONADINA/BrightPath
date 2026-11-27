// Retired duplicate: canonical, complete self-export lives in NestJS.
import { serve } from "../_shared/release-contained-serve.ts";
import { corsHeaders } from "../_shared/cors.ts";

export const CANONICAL_GDPR_EXPORT_ROUTE = "POST /gdpr/me/data-export";

// The retired endpoint's one real dependency is its CORS origin policy; the
// served handler is built through this seam so tests drive exactly what is
// deployed (INV-VERIFY-024).
export interface RetiredGdprExportDependencies {
  corsHeaders: (origin?: string | null) => Record<string, string>;
}

export function createRetiredGdprExportHandler(
  overrides: Partial<RetiredGdprExportDependencies> = {},
): (req: Request) => Response {
  const dependencies: RetiredGdprExportDependencies = {
    corsHeaders,
    ...overrides,
  };
  return (req: Request): Response => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: dependencies.corsHeaders(req.headers.get("origin")),
      });
    }
    return new Response(
      JSON.stringify({
        error: "This incomplete export endpoint has been retired",
        canonical_route: CANONICAL_GDPR_EXPORT_ROUTE,
      }),
      {
        status: 410,
        headers: {
          ...dependencies.corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  };
}

export const handleRetiredGdprExport = createRetiredGdprExportHandler();

if (import.meta.main) serve(handleRetiredGdprExport);
