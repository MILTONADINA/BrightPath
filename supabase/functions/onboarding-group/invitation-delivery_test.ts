import {
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import { dispatchPrincipalInvitation } from "./invitation-delivery.ts";

Deno.test("principal invitation dispatch uses the service credential and canonical contract", async () => {
  let capturedName = "";
  let capturedOptions: Record<string, unknown> | undefined;
  const client = {
    functions: {
      invoke: (
        name: string,
        options: Record<string, unknown>,
      ) => {
        capturedName = name;
        capturedOptions = options;
        return Promise.resolve({ data: { success: true }, error: null });
      },
    },
  };

  const result = await dispatchPrincipalInvitation(client, "service-secret", {
    tenantId: "tenant-a",
    email: "PRINCIPAL@example.org",
    token: "invite token",
    schoolName: "Kisumu Academy",
    frontendUrl: "https://app.example.org/",
  });

  assertEquals(result, { delivered: true });
  assertEquals(capturedName, "send-invitation-email");
  const headers = capturedOptions?.headers as Record<string, string>;
  assertEquals(headers, {
    Authorization: "Bearer service-secret",
    "x-idempotency-key": "principal-invitation:invite token",
  });
  const body = capturedOptions?.body as Record<string, string>;
  assertEquals(body.tenant_id, "tenant-a");
  assertEquals(body.email, "principal@example.org");
  assertEquals(body.role, "principal");
  assertEquals(body.school_name, "Kisumu Academy");
  assertStringIncludes(
    body.invitation_url,
    "https://app.example.org/accept-invitation?token=invite%20token",
  );
});

Deno.test("principal invitation dispatch treats resolved invoke errors as delivery failure", async () => {
  const client = {
    functions: {
      invoke: () => Promise.resolve({ data: null, error: { message: "503" } }),
    },
  };

  assertEquals(
    await dispatchPrincipalInvitation(client, "service-secret", {
      tenantId: "tenant-a",
      email: "principal@example.org",
      token: "token",
      schoolName: "School",
      frontendUrl: "https://app.example.org",
    }),
    { delivered: false, error: "Invitation delivery failed" },
  );
});

Deno.test("principal invitation dispatch requires the nested function to confirm success", async () => {
  const client = {
    functions: {
      invoke: () => Promise.resolve({ data: { success: false }, error: null }),
    },
  };

  assertEquals(
    await dispatchPrincipalInvitation(client, "service-secret", {
      tenantId: "tenant-a",
      email: "principal@example.org",
      token: "token",
      schoolName: "School",
      frontendUrl: "https://app.example.org",
    }),
    { delivered: false, error: "Invitation delivery failed" },
  );
});
