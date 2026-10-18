import { deliveryLogWriteConfirmed } from "./delivery-write-result.ts";

export type ProviderMappingDisposition = "mapped" | "queued" | "unrecorded";

function errorCode(error: unknown): string {
  return error && typeof error === "object" && "code" in error
    ? String((error as { code: unknown }).code)
    : "";
}

/**
 * Persist Meta's real WAMID or durably queue the exact repair identity. A send
 * was already accepted at this point, so the caller must keep its replay open
 * for both queued and unrecorded outcomes (INV-CONC-002).
 */
export async function persistAcceptedWhatsAppMapping(
  // deno-lint-ignore no-explicit-any
  client: any,
  args: {
    tenantId: string;
    communicationLogId: string;
    providerMessageId: string;
    sentAt: string;
  },
): Promise<ProviderMappingDisposition> {
  const mappingWrite = await client
    .from("communication_logs")
    .update({
      provider_message_id: args.providerMessageId,
      status: "sent",
      sent_at: args.sentAt,
    })
    .eq("id", args.communicationLogId)
    .eq("tenant_id", args.tenantId)
    .select("id")
    .maybeSingle();
  if (deliveryLogWriteConfirmed(mappingWrite)) return "mapped";

  const { error } = await client.from("webhook_logs").insert({
    tenant_id: args.tenantId,
    provider: "whatsapp",
    event_type: "provider_message_mapping_pending",
    event_id: `mapping:${args.providerMessageId}`,
    payload: {
      communication_log_id: args.communicationLogId,
      provider_message_id: args.providerMessageId,
      sent_at: args.sentAt,
    },
    status: "pending",
    error_message: "Meta accepted the send before WAMID mapping persisted",
  });
  return !error || errorCode(error) === "23505" ? "queued" : "unrecorded";
}
