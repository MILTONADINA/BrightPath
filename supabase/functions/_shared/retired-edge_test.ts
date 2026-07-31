import {
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { retiredEdgeResponse } from "./retired-edge.ts";

Deno.test("retired edge endpoints fail closed and name their canonical replacement", async () => {
  const response = retiredEdgeResponse(
    new Request("https://project.example/functions/v1/legacy", {
      headers: { Origin: "https://bright-path-ten.vercel.app" },
    }),
    "/onboarding/invitation/accept",
  );

  assertEquals(response.status, 410);
  assertEquals(await response.json(), {
    error: "This legacy edge endpoint has been retired",
    code: "EDGE_ENDPOINT_RETIRED",
    replacement: "/onboarding/invitation/accept",
  });
  assertEquals(
    response.headers.get("access-control-allow-origin"),
    "https://bright-path-ten.vercel.app",
  );
});
