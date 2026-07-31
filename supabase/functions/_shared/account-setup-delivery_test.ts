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
        return Promise.resolve(
          outcomes.send ?? { data: { success: true }, error: null },
        );
      },
    },
  };
  return { client, calls };
}

const params = {
  email: " STAFF@Example.org ",
  role: "teacher",
  frontendUrl: "https://app.example.org/",
  serviceKey: "service-secret",
};

Deno.test("account setup generates a recovery link and sends it with service authorization", async () => {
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
        headers: { Authorization: "Bearer service-secret" },
        body: {
          email: "staff@example.org",
          invitation_url:
            "https://project.supabase.co/auth/v1/verify?type=recovery&token=abc",
          role: "teacher",
        },
      },
    },
  ]);
});

Deno.test("recovery-link generation failure rolls back before rejecting", async () => {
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
  assertEquals(rollbacks, 1);
  assertEquals(calls.map((call) => call.name), ["generateLink"]);
});

Deno.test("resolved mailer failure rolls back before rejecting", async () => {
  const { client } = fakeClient({
    send: { data: null, error: { message: "provider unavailable" } },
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
  assertEquals(rollbacks, 1);
});

Deno.test("simulated email is not secure delivery and rolls back", async () => {
  const { client } = fakeClient({
    send: {
      data: { success: true, simulation: true },
      error: null,
    },
  });
  let rollbacks = 0;

  await assertRejects(
    () =>
      deliverAccountSetupOrRollback(client, params, () => {
        rollbacks += 1;
        return Promise.resolve();
      }),
    AccountSetupDeliveryError,
    "email delivery failed",
  );
  assertEquals(rollbacks, 1);
});

Deno.test("missing frontend configuration rolls back without inventing a redirect", async () => {
  const { client, calls } = fakeClient();
  let rollbacks = 0;

  await assertRejects(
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
  assertEquals(rollbacks, 1);
  assertEquals(calls, []);
});
