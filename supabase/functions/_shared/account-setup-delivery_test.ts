import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type AccountSetupDeliveryClient,
  AccountSetupDeliveryError,
  deliverAccountSetupOrRollback,
} from "./account-setup-delivery.ts";

interface ClientOutcomes {
  link?: {
    data: { properties: { action_link?: string | null } | null } | null;
    error: unknown;
  };
  send?: { data: unknown; error: unknown };
  sendThrows?: Error;
}

function fakeClient(outcomes: ClientOutcomes = {}) {
  const calls: Array<{ name: string; value: unknown }> = [];
  const client: AccountSetupDeliveryClient = {
    auth: {
      admin: {
        generateLink(params) {
          calls.push({ name: "generateLink", value: params });
          return Promise.resolve(
            outcomes.link ?? {
              data: {
                properties: {
                  action_link:
                    "https://project.supabase.co/auth/v1/verify?type=recovery&token=abc",
                },
              },
              error: null,
            },
          );
        },
      },
    },
    functions: {
      invoke(name, options) {
        calls.push({ name, value: options });
        if (outcomes.sendThrows) return Promise.reject(outcomes.sendThrows);
        return Promise.resolve(
          outcomes.send ?? { data: { success: true }, error: null },
        );
      },
    },
  };
  return { client, calls };
}

const params = {
  accountId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  tenantId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  email: " STAFF@Example.org ",
  role: "teacher",
  frontendUrl: "https://app.example.org/",
  serviceKey: "service-secret",
};

Deno.test("account setup sends one stable, tenant-scoped delivery operation", async () => {
  const { client, calls } = fakeClient();
  let rollbacks = 0;

  await deliverAccountSetupOrRollback(client, params, () => {
    rollbacks += 1;
    return Promise.resolve();
  });

  assertEquals(rollbacks, 0);
  assertEquals(calls, [
    {
      name: "generateLink",
      value: {
        type: "recovery",
        email: "staff@example.org",
        options: { redirectTo: "https://app.example.org/reset-password" },
      },
    },
    {
      name: "send-invitation-email",
      value: {
        headers: {
          Authorization: "Bearer service-secret",
          "x-idempotency-key":
            "account-setup:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        },
        body: {
          tenant_id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          email: "staff@example.org",
          invitation_url:
            "https://project.supabase.co/auth/v1/verify?type=recovery&token=abc",
          role: "teacher",
        },
      },
    },
  ]);
});

Deno.test("recovery-link generation failure is definite and rolls back", async () => {
  const { client, calls } = fakeClient({
    link: { data: { properties: null }, error: { message: "auth down" } },
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
    "link generation failed",
  );

  assertEquals(error.stage, "link");
  assertEquals(error.certainty, "definite");
  assertEquals(rollbacks, 1);
  assertEquals(calls.map((call) => call.name), ["generateLink"]);
});

Deno.test("resolved invoke transport failure preserves an ambiguous account", async () => {
  const { client, calls } = fakeClient({
    send: { data: null, error: { message: "provider response lost" } },
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
    "email delivery failed",
  );

  assertEquals(error.stage, "delivery");
  assertEquals(error.certainty, "in_doubt");
  assertEquals(rollbacks, 0);
  assertEquals(calls.map((call) => call.name), [
    "generateLink",
    "send-invitation-email",
  ]);
});

Deno.test("thrown invoke response loss preserves an account behind a delivered link", async () => {
  const { client, calls } = fakeClient({
    sendThrows: new Error("connection lost after dispatch"),
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
    "email delivery failed",
  );

  assertEquals(error.certainty, "in_doubt");
  assertEquals(rollbacks, 0);
  assertEquals(calls.length, 2);
});

Deno.test("raw mailer 409 in_doubt replay never deletes the target account", async () => {
  const { client } = fakeClient({
    send: {
      data: null,
      error: {
        context: new Response(
          JSON.stringify({ success: false, in_doubt: true }),
          { status: 409 },
        ),
      },
    },
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
  );
  assertEquals(error.certainty, "in_doubt");
  assertEquals(rollbacks, 0);
});

Deno.test("explicit provider rejection is definite and rolls back", async () => {
  const { client } = fakeClient({
    send: {
      data: null,
      error: {
        context: new Response(
          JSON.stringify({ success: false, error: "provider rejected" }),
          { status: 502 },
        ),
      },
    },
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
  );
  assertEquals(error.certainty, "definite");
  assertEquals(rollbacks, 1);
});

Deno.test("simulated email is definite nondelivery and rolls back", async () => {
  const { client } = fakeClient({
    send: {
      data: { success: true, simulation: true },
      error: null,
    },
  });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
  );
  assertEquals(error.certainty, "definite");
  assertEquals(rollbacks, 1);
});

Deno.test("missing mailer acknowledgement is ambiguous and preserves rows", async () => {
  const { client } = fakeClient({ send: { data: null, error: null } });
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
  );
  assertEquals(error.certainty, "in_doubt");
  assertEquals(rollbacks, 0);
});

Deno.test("missing frontend configuration rolls back without sending", async () => {
  const { client, calls } = fakeClient();
  let rollbacks = 0;

  const error = await assertRejects(
    () =>
      deliverAccountSetupOrRollback(
        client,
        { ...params, frontendUrl: "" },
        () => {
          rollbacks += 1;
          return Promise.resolve();
        },
      ),
    AccountSetupDeliveryError,
    "redirect URL is unavailable",
  );
  assertEquals(error.certainty, "definite");
  assertEquals(rollbacks, 1);
  assertEquals(calls, []);
});
