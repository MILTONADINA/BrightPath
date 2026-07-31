import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { classifyInfobipResult } from "./infobip-result.ts";

Deno.test("R97-33: Infobip HTTP 200 rejection is reported as failed", () => {
  assertEquals(
    classifyInfobipResult(true, {
      messages: [{
        messageId: "rejected-message",
        status: { groupId: 5, groupName: "REJECTED" },
      }],
    }),
    {
      success: false,
      logStatus: "failed",
      messageId: "rejected-message",
    },
  );
});

Deno.test("R97-33: Infobip accepted response remains successful", () => {
  assertEquals(
    classifyInfobipResult(true, {
      messages: [{
        messageId: "accepted-message",
        status: { groupId: 1, groupName: "PENDING" },
      }],
    }),
    {
      success: true,
      logStatus: "sent",
      messageId: "accepted-message",
    },
  );
});

Deno.test("R97-33: Infobip HTTP failure remains failed", () => {
  assertEquals(
    classifyInfobipResult(false, {
      messages: [{
        messageId: "http-failure",
        status: { groupId: 1, groupName: "PENDING" },
      }],
    }),
    {
      success: false,
      logStatus: "failed",
      messageId: "http-failure",
    },
  );
});
