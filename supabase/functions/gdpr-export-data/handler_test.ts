// INV-VERIFY-024: behavioural proof for the served, retired gdpr-export-data
// handler. The tests build the handler through its exported factory (the same
// one that produces the deployed `handleRetiredGdprExport`) and assert the
// refusal and that no partial export is collected or sent anywhere.
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  CANONICAL_GDPR_EXPORT_ROUTE,
  createRetiredGdprExportHandler,
  handleRetiredGdprExport,
} from "./index.ts";
import { observeRetired } from "../_shared/testing/retired-email-harness.ts";

const PORTAL = "https://bright-path-ten.vercel.app";

function recordingCors() {
  const origins: Array<string | null | undefined> = [];
  const policy = (origin?: string | null) => {
    origins.push(origin);
    return { "Access-Control-Allow-Origin": "https://policy.test" };
  };
  return { policy, origins };
}

function exportRequest(origin = PORTAL): Request {
  return new Request("https://edge.test/gdpr-export-data", {
    method: "POST",
    headers: {
      Authorization: "Bearer data-subject-jwt",
      "Content-Type": "application/json",
      origin,
    },
    body: JSON.stringify({ user_id: "someone-else" }),
  });
}

Deno.test("gdpr-export-data handler: refusal and preflight both use the injected origin policy", async () => {
  const cors = recordingCors();
  const handler = createRetiredGdprExportHandler({ corsHeaders: cors.policy });

  const refused = handler(exportRequest());
  assertEquals(refused.status, 410);
  assertEquals(
    refused.headers.get("Access-Control-Allow-Origin"),
    "https://policy.test",
  );
  assertEquals(await refused.json(), {
    error: "This incomplete export endpoint has been retired",
    canonical_route: CANONICAL_GDPR_EXPORT_ROUTE,
  });

  const preflight = handler(
    new Request("https://edge.test/gdpr-export-data", {
      method: "OPTIONS",
      headers: { origin: PORTAL },
    }),
  );
  assertEquals(preflight.status, 200);
  assertEquals(await preflight.text(), "ok");
  assertEquals(cors.origins, [PORTAL, PORTAL]);
});

Deno.test("gdpr-export-data handler: an authenticated export request collects and sends nothing", async () => {
  const handler = createRetiredGdprExportHandler();

  const outcome = await observeRetired(handler, exportRequest());

  assertEquals(outcome.status, 410);
  assertEquals(outcome.body, {
    error: "This incomplete export endpoint has been retired",
    canonical_route: CANONICAL_GDPR_EXPORT_ROUTE,
  });
  assertEquals(outcome.outbound, []);
});

Deno.test("gdpr-export-data handler: the served refusal never echoes a look-alike origin", async () => {
  const response = handleRetiredGdprExport(exportRequest(`${PORTAL}.evil.test`));

  assertEquals(response.status, 410);
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), PORTAL);
  assertEquals(
    (await response.json()).canonical_route,
    CANONICAL_GDPR_EXPORT_ROUTE,
  );
});
