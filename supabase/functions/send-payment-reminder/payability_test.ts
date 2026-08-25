import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { isPayableReminderInvoice } from "./reminder-dispatch.ts";

Deno.test("manual reminders require an outstanding lifecycle status and positive debt", () => {
  for (const status of ["pending", "partial", "overdue"]) {
    assertEquals(
      isPayableReminderInvoice({
        status,
        total_amount: "100.00",
        amount_paid: "25.00",
      }),
      true,
    );
  }

  for (
    const invoice of [
      { status: "paid", total_amount: "100.00", amount_paid: "100.00" },
      { status: "draft", total_amount: "100.00", amount_paid: "0.00" },
      { status: "pending", total_amount: "100.00", amount_paid: "100.00" },
      { status: "overdue", total_amount: "100.00", amount_paid: "125.00" },
    ]
  ) {
    assertEquals(isPayableReminderInvoice(invoice), false);
  }
});
