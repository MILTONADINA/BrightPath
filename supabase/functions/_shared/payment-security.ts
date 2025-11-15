import { createClient } from "https://esm.sh/@supabase/supabase-js@2.44.4";

interface OverpaymentDetails {
  invoice_id: string;
  tenant_id: string;
  payment_amount: number;
  outstanding_balance: number;
  overpayment: number;
  provider: "stripe" | "mpesa" | "airtel" | "mtn";
  provider_reference: string;
}

/**
 * Logs a high-severity security event when a payment amount exceeds the outstanding invoice balance.
 * This is a critical check to detect potential fraud or system errors.
 *
 * @param details - The details of the overpayment event.
 */
export async function logOverpayment(details: OverpaymentDetails): Promise<void> {
  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error } = await supabaseClient.from("security_audit_log").insert({
      event_type: "payment_amount_mismatch",
      metadata: {
        invoice_id: details.invoice_id,
        tenant_id: details.tenant_id,
        payment_amount: details.payment_amount,
        outstanding_balance: details.outstanding_balance,
        overpayment: details.overpayment,
        provider: details.provider,
        provider_reference: details.provider_reference,
      },
      severity: "high",
      description: `Payment from ${details.provider} of ${details.payment_amount} exceeds outstanding balance of ${details.outstanding_balance} for invoice ${details.invoice_id}.`,
    });

    if (error) {
      console.error("Failed to log overpayment to security audit log:", error);
    }
  } catch (error) {
    console.error("Unexpected error while logging overpayment:", error);
  }
}
