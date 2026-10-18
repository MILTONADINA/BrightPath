import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  CanonicalProvisioningError,
  CanonicalProvisioningReconciliationRequired,
  canonicalProvisioningUrl,
  invokeCanonicalProvisioning,
} from "./canonical-provisioning.ts";

Deno.test("canonical provisioning preserves caller auth and operation identity", async () => {
  let request: Request | null = null;
  const result = await invokeCanonicalProvisioning(
    "students",
    { first_name: "Amina" },
    {
      backendUrl: "https://api.example.test/api/v1/",
      authorization: "Bearer caller-token",
      operationKey: "import:students:4",
      fetcher: (input, init) => {
        request = new Request(input, init);
        return Promise.resolve(
          new Response(JSON.stringify({ id: "student-1" }), {
            status: 201,
            headers: { "content-type": "application/json" },
          }),
        );
      },
    },
  );

  assertEquals(result, { id: "student-1" });
  assertEquals(request?.url, "https://api.example.test/api/v1/students");
  assertEquals(request?.headers.get("authorization"), "Bearer caller-token");
  assertEquals(
    request?.headers.get("idempotency-key"),
    "import:students:4",
  );
  assertEquals(await request?.json(), { first_name: "Amina" });
});

Deno.test("canonical provisioning rejects unavailable or non-JSON authority", async () => {
  assertEquals(
    canonicalProvisioningUrl(
      "https://api.example.test",
      "guardians/import-link",
    ),
    "https://api.example.test/api/v1/guardians/import-link",
  );
  await assertRejects(
    () =>
      invokeCanonicalProvisioning("staff", {}, {
        backendUrl: "",
        authorization: "Bearer caller-token",
        operationKey: "staff:1",
      }),
    CanonicalProvisioningError,
    "not configured",
  );
  await assertRejects(
    () =>
      invokeCanonicalProvisioning("staff", {}, {
        backendUrl: "https://api.example.test",
        authorization: "Bearer caller-token",
        operationKey: "staff:1",
        fetcher: () =>
          Promise.resolve(new Response("bad request", { status: 400 })),
      }),
    CanonicalProvisioningError,
    "invalid response",
  );
});

Deno.test("canonical provisioning propagates a safe backend refusal", async () => {
  await assertRejects(
    () =>
      invokeCanonicalProvisioning("students/provisioned-account", {}, {
        backendUrl: "https://api.example.test",
        authorization: "Bearer caller-token",
        operationKey: "student:1",
        fetcher: () =>
          Promise.resolve(
            new Response(JSON.stringify({ message: "Student limit reached" }), {
              status: 409,
            }),
          ),
      }),
    CanonicalProvisioningError,
    "Student limit reached",
  );
});

Deno.test("canonical provisioning preserves a typed reconciliation identity", async () => {
  const error = await invokeCanonicalProvisioning("staff", {}, {
    backendUrl: "https://api.example.test",
    authorization: "Bearer caller-token",
    operationKey: "staff:pending",
    fetcher: () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            statusCode: 202,
            code: "PROVISIONING_RECONCILIATION_REQUIRED",
            reconciliation_id: "attempt-7",
            stage: "auth_dispatching",
          }),
          { status: 202 },
        ),
      ),
  }).catch((caught: unknown) => caught);

  if (!(error instanceof CanonicalProvisioningReconciliationRequired)) {
    throw error;
  }
  assertEquals(error.reconciliationId, "attempt-7");
  assertEquals(error.stage, "auth_dispatching");
});

Deno.test("canonical provisioning gives malformed pending output a retry identity", async () => {
  const error = await invokeCanonicalProvisioning(
    "guardians/import-link",
    {},
    {
      backendUrl: "https://api.example.test",
      authorization: "Bearer caller-token",
      operationKey: "guardian:pending",
      fetcher: () =>
        Promise.resolve(
          new Response(
            JSON.stringify({ provisioning_status: "pending_reconciliation" }),
            { status: 202 },
          ),
        ),
    },
  ).catch((caught: unknown) => caught);
  if (!(error instanceof CanonicalProvisioningReconciliationRequired)) {
    throw error;
  }
  assertEquals(error.reconciliationId, "guardian:pending");
  assertEquals(error.stage, "canonical_response_in_doubt");
});

Deno.test("canonical provisioning recognizes a pending result inside the Nest envelope", async () => {
  const error = await invokeCanonicalProvisioning("guardians/import-link", {}, {
    backendUrl: "https://api.example.test",
    authorization: "Bearer caller-token",
    operationKey: "guardian:wrapped-pending",
    fetcher: () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              provisioning_status: "pending_reconciliation",
              reconciliation_id: "attempt-wrapped",
            },
          }),
          { status: 201 },
        ),
      ),
  }).catch((caught: unknown) => caught);

  if (!(error instanceof CanonicalProvisioningReconciliationRequired)) {
    throw error;
  }
  assertEquals(error.reconciliationId, "attempt-wrapped");
  assertEquals(error.stage, "setup_in_doubt");
});

Deno.test("canonical transport loss is retryable by its stable operation identity", async () => {
  for (
    const fetcher of [
      () => Promise.reject(new Error("socket closed")),
      () =>
        Promise.resolve(
          new Response(JSON.stringify({ message: "gateway failed" }), {
            status: 503,
          }),
        ),
      () =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              code: "IDEMPOTENCY_OUTCOME_INDETERMINATE",
            }),
            { status: 409 },
          ),
        ),
      () => Promise.resolve(new Response("truncated", { status: 201 })),
      () => Promise.resolve(new Response(null, { status: 201 })),
    ]
  ) {
    const error = await invokeCanonicalProvisioning("staff", {}, {
      backendUrl: "https://api.example.test",
      authorization: "Bearer caller-token",
      operationKey: "staff:transport-loss",
      fetcher,
    }).catch((caught: unknown) => caught);
    if (!(error instanceof CanonicalProvisioningReconciliationRequired)) {
      throw error;
    }
    assertEquals(error.reconciliationId, "staff:transport-loss");
    assertEquals(error.stage, "canonical_response_in_doubt");
  }
});
