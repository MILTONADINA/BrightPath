export interface InfobipResponseBody {
  messages?: Array<{
    messageId?: string;
    status?: {
      groupId?: number;
      groupName?: string;
    };
  }>;
}

export interface InfobipSendOutcome {
  success: boolean;
  logStatus: "sent" | "failed";
  messageId?: string;
}

const FAILED_GROUP_IDS = new Set([2, 4, 5]);
const FAILED_GROUP_NAMES = new Set([
  "EXPIRED",
  "FAILED",
  "REJECTED",
  "UNDELIVERABLE",
]);

export function classifyInfobipResult(
  httpOk: boolean,
  data: InfobipResponseBody,
): InfobipSendOutcome {
  const message = data.messages?.[0];
  const groupId = message?.status?.groupId;
  const groupName = message?.status?.groupName?.trim().toUpperCase();
  const providerFailed =
    (groupId !== undefined && FAILED_GROUP_IDS.has(groupId)) ||
    (groupName !== undefined && FAILED_GROUP_NAMES.has(groupName));
  const success = httpOk && !providerFailed;

  return {
    success,
    logStatus: success ? "sent" : "failed",
    messageId: message?.messageId,
  };
}
