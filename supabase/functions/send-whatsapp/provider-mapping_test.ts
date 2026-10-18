import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { persistAcceptedWhatsAppMapping } from "./provider-mapping.ts";

function fake(
  mappingRows: unknown[],
  mappingError: unknown,
  queueError: unknown,
) {
  const queued: Record<string, unknown>[] = [];
  return {
    queued,
    client: {
      from(table: string) {
        if (table === "webhook_logs") {
          return {
            insert(row: Record<string, unknown>) {
              queued.push(row);
              return Promise.resolve({ error: queueError });
            },
          };
        }
        return {
          update() {
            const chain = {
              eq() {
                return chain;
              },
              select() {
                return chain;
              },
              maybeSingle() {
                return Promise.resolve({
                  data: mappingRows[0] ?? null,
                  error: mappingError,
                });
              },
            };
            return chain;
          },
        };
      },
    },
  };
}

const ARGS = {
  tenantId: "tenant-map-tag",
  communicationLogId: "log-map-tag",
  providerMessageId: "wamid.map-tag",
  sentAt: "2026-08-24T12:00:00.000Z",
};

Deno.test("an accepted WAMID is mapped when the exact tracking row confirms", async () => {
  const db = fake([{ id: ARGS.communicationLogId }], null, null);
  assertEquals(await persistAcceptedWhatsAppMapping(db.client, ARGS), "mapped");
  assertEquals(db.queued, []);
});

Deno.test("a lost mapping becomes durable reconciliation work", async () => {
  const db = fake([], { code: "08006", message: "down" }, null);
  assertEquals(await persistAcceptedWhatsAppMapping(db.client, ARGS), "queued");
  assertEquals(db.queued[0].event_id, `mapping:${ARGS.providerMessageId}`);
  assertEquals(db.queued[0].tenant_id, ARGS.tenantId);
});

Deno.test("a mapping and queue write failure remains unresolved", async () => {
  const db = fake([], { code: "08006" }, { code: "08006" });
  assertEquals(
    await persistAcceptedWhatsAppMapping(db.client, ARGS),
    "unrecorded",
  );
});
