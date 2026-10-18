import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  applyWhatsAppStatus,
  applyWhatsAppStatusWithRecovery,
  recordUnmatchedWhatsAppStatus,
  shouldAdvanceWhatsAppStatus,
  type WhatsAppStatusEvent,
} from "./status-persistence.ts";

const EVENT: WhatsAppStatusEvent = {
  id: "wamid.status-tag",
  status: "delivered",
  timestamp: "1787529600",
};

function clientWithRows(initial: Array<{ id: string; status: string }>) {
  const rows = initial.map((row) => ({
    provider_message_id: EVENT.id,
    tenant_id: "tenant-status-tag",
    provider: "whatsapp",
    ...row,
  }));
  const updates: Record<string, unknown>[] = [];
  const webhookLogs: Record<string, unknown>[] = [];
  let webhookError: unknown = null;
  let pendingMapping: Record<string, unknown> | null = null;
  const client = {
    from(table: string) {
      if (table === "webhook_logs") {
        return {
          insert(row: Record<string, unknown>) {
            webhookLogs.push(row);
            return Promise.resolve({ error: webhookError });
          },
          select() {
            const chain = {
              eq() {
                return chain;
              },
              maybeSingle() {
                return Promise.resolve({ data: pendingMapping, error: null });
              },
            };
            return chain;
          },
          update(values: Record<string, unknown>) {
            const chain = {
              eq() {
                return chain;
              },
              select() {
                if (!pendingMapping) {
                  return Promise.resolve({ data: [], error: null });
                }
                Object.assign(pendingMapping, values);
                return Promise.resolve({
                  data: [{ id: pendingMapping.id }],
                  error: null,
                });
              },
            };
            return chain;
          },
        };
      }
      if (table !== "communication_logs") throw new Error("wrong table");
      return {
        select() {
          let providerId = "";
          const chain = {
            eq(column: string, value: unknown) {
              if (column === "provider_message_id") providerId = String(value);
              return chain;
            },
            limit() {
              return Promise.resolve({
                data: rows.filter((row) =>
                  row.provider_message_id === providerId
                ).map((row) => ({ ...row })),
                error: null,
              });
            },
          };
          return chain;
        },
        update(values: Record<string, unknown>) {
          let id = "";
          let expectedStatus: string | undefined;
          const chain = {
            eq(column: string, value: unknown) {
              if (column === "id") id = String(value);
              if (column === "status") expectedStatus = String(value);
              return chain;
            },
            select() {
              const row = rows.find((candidate) => candidate.id === id);
              if (
                !row ||
                (expectedStatus !== undefined && row.status !== expectedStatus)
              ) {
                return Promise.resolve({ data: [], error: null });
              }
              updates.push(values);
              Object.assign(row, values);
              return Promise.resolve({ data: [{ id }], error: null });
            },
          };
          return chain;
        },
      };
    },
  };
  return {
    client,
    rows,
    updates,
    webhookLogs,
    setWebhookError: (error: unknown) => webhookError = error,
    installPendingMapping: (mapping: Record<string, unknown>) => {
      pendingMapping = mapping;
    },
    pendingMapping: () => pendingMapping,
  };
}

Deno.test("delivery statuses advance monotonically and failed is terminal", () => {
  assertEquals(shouldAdvanceWhatsAppStatus("sent", "delivered"), true);
  assertEquals(shouldAdvanceWhatsAppStatus("delivered", "read"), true);
  assertEquals(shouldAdvanceWhatsAppStatus("read", "delivered"), false);
  assertEquals(shouldAdvanceWhatsAppStatus("failed", "read"), false);
  assertEquals(shouldAdvanceWhatsAppStatus("sent", "failed"), true);
});

Deno.test("a delayed status cannot regress read or clear its timestamps", async () => {
  const fake = clientWithRows([{ id: "log-1", status: "read" }]);
  assertEquals(await applyWhatsAppStatus(fake.client, EVENT), "stale");
  assertEquals(fake.updates, []);
  assertEquals(fake.rows[0].status, "read");
});

Deno.test("an advancing status uses a scoped CAS and writes no null fields", async () => {
  const fake = clientWithRows([{ id: "log-1", status: "sent" }]);
  assertEquals(await applyWhatsAppStatus(fake.client, EVENT), "applied");
  assertEquals(fake.updates.length, 1);
  assertEquals(fake.updates[0].status, "delivered");
  assertEquals(typeof fake.updates[0].delivered_at, "string");
  assertEquals("error_message" in fake.updates[0], false);
});

Deno.test("an untracked status is distinct from a lookup failure", async () => {
  assertEquals(
    await applyWhatsAppStatus(clientWithRows([]).client, EVENT),
    "no_match",
  );
});

Deno.test("untracked status acknowledgement requires a durable row; duplicate is already durable", async () => {
  const fake = clientWithRows([]);
  assertEquals(await recordUnmatchedWhatsAppStatus(fake.client, EVENT), true);
  assertEquals(fake.webhookLogs[0].event_id, `delivery-status:${EVENT.id}`);

  fake.setWebhookError({ code: "23505", message: "duplicate" });
  assertEquals(await recordUnmatchedWhatsAppStatus(fake.client, EVENT), true);
  fake.setWebhookError({ code: "08006", message: "down" });
  assertEquals(await recordUnmatchedWhatsAppStatus(fake.client, EVENT), false);
});

Deno.test("a callback repairs a queued WAMID mapping before applying status", async () => {
  const fake = clientWithRows([{ id: "log-1", status: "pending" }]);
  fake.rows[0].provider_message_id = "wa-local-id";
  fake.installPendingMapping({
    id: "mapping-work-1",
    tenant_id: "tenant-status-tag",
    status: "pending",
    payload: {
      communication_log_id: "log-1",
      sent_at: "2026-08-24T11:59:00.000Z",
    },
  });

  assertEquals(
    await applyWhatsAppStatusWithRecovery(fake.client, EVENT),
    "applied",
  );
  assertEquals(fake.rows[0].provider_message_id, EVENT.id);
  assertEquals(fake.rows[0].status, "delivered");
  assertEquals(fake.pendingMapping()?.status, "processed");
});
