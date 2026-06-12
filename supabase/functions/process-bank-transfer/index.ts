// Edge Function: Process Bank Transfer Request
// Creates bank transfer request and sends payment instructions via email
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface RequestBody {
  invoiceId?: string;
  subscriptionId?: string;
  amount: number;
  currency?: string;
  userBankName: string;
  userAccountName: string;
  userAccountNumber: string;
}

// HTML escaping to prevent XSS in emails
function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Input validation
function validateBankTransferRequest(body: RequestBody): void {
  // Validate amount
  if (!body.amount || typeof body.amount !== "number" || body.amount <= 0 || body.amount > 10000000) {
    throw new Error("Invalid amount. Amount must be between 1 and 10,000,000");
  }

  // Validate bank name
  if (!body.userBankName || body.userBankName.trim().length === 0 || body.userBankName.length > 100) {
    throw new Error("Invalid bank name. Must be 1-100 characters");
  }

  // Validate account name
  if (!body.userAccountName || body.userAccountName.trim().length === 0 || body.userAccountName.length > 100) {
    throw new Error("Invalid account name. Must be 1-100 characters");
  }

  // Validate account number
  if (!body.userAccountNumber || !/^[0-9]{8,20}$/.test(body.userAccountNumber)) {
    throw new Error("Invalid account number. Must be 8-20 digits");
  }

  // Validate currency
  if (body.currency && !/^[A-Z]{3}$/.test(body.currency)) {
    throw new Error("Invalid currency code. Must be 3 uppercase letters");
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Invalid authorization");
    }

    // Get tenant_id
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (profileError || !profile?.tenant_id) {
      throw new Error("No tenant found");
    }

    const body: RequestBody = await req.json();

    // Validate input
    validateBankTransferRequest(body);

    // Resolve invoice/subscription server-side, scoped to the caller's tenant.
    // Prevents IDOR: a caller cannot attach an invoice/subscription they don't
    // own, and the charged amount is derived from the owned invoice (not trusted
    // from the request body).
    let resolvedInvoiceId: string | null = null;
    let resolvedSubscriptionId: string | null = null;
    let resolvedAmount = body.amount;

    if (body.invoiceId) {
      const { data: invoice } = await supabase
        .from("invoices")
        .select("id,total_amount,tenant_id")
        .eq("id", body.invoiceId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (!invoice) {
        return new Response(
          JSON.stringify({ success: false, error: "Invoice not found" }),
          {
            status: 404,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          }
        );
      }

      resolvedInvoiceId = invoice.id;
      // Derive the amount from the owned invoice; never trust the caller's amount.
      resolvedAmount = Number(invoice.total_amount);
    }

    if (body.subscriptionId) {
      const { data: subscription } = await supabase
        .from("subscriptions")
        .select("id,tenant_id")
        .eq("id", body.subscriptionId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (!subscription) {
        return new Response(
          JSON.stringify({ success: false, error: "Subscription not found" }),
          {
            status: 404,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          }
        );
      }

      resolvedSubscriptionId = subscription.id;
    }

    // Check idempotency key
    const idempotencyKey = req.headers.get("idempotency-key");
    if (idempotencyKey) {
      const { data: existingAttempt } = await supabase
        .rpc("check_idempotency_key", {
          p_user_id: user.id,
          p_idempotency_key: idempotencyKey,
        });

      if (existingAttempt) {
        // Return existing response
        const { data: existingTransfer } = await supabase
          .from("bank_transfer_requests")
          .select("*")
          .eq("created_by", user.id)
          .eq("metadata->idempotency_key", idempotencyKey)
          .single();

        if (existingTransfer) {
          return new Response(
            JSON.stringify({
              success: true,
              transferRequest: {
                id: existingTransfer.id,
                reference_number: existingTransfer.reference_number,
                amount: existingTransfer.amount,
                currency: existingTransfer.currency,
              },
              message: "Request already processed (idempotent)",
            }),
            {
              status: 200,
              headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
            }
          );
        }
      }
    }

    // Check rate limit (5 attempts per hour)
    const { data: isUnderLimit } = await supabase.rpc(
      "check_payment_rate_limit",
      {
        p_user_id: user.id,
        p_limit: 5,
        p_window_minutes: 60,
      }
    );

    if (!isUnderLimit) {
      throw new Error(
        "Too many payment attempts. Please wait before trying again."
      );
    }

    // Log payment attempt
    await supabase.from("payment_attempts").insert({
      user_id: user.id,
      tenant_id: profile.tenant_id,
      payment_method: "bank_transfer",
      amount: resolvedAmount,
      currency: body.currency || "KES",
      status: "initiated",
      idempotency_key: idempotencyKey,
      metadata: {
        bank_name: body.userBankName,
        idempotency_key: idempotencyKey,
      },
    });

    // Get default bank account for receiving payments
    const { data: bankAccount, error: bankError } = await supabase
      .from("bank_account_settings")
      .select("*")
      .eq("currency", body.currency || "KES")
      .eq("is_active", true)
      .eq("is_default", true)
      .single();

    if (bankError || !bankAccount) {
      throw new Error("Bank account not configured. Please contact support.");
    }

    // Create bank transfer request
    const { data: transferRequest, error: transferError } = await supabase
      .from("bank_transfer_requests")
      .insert({
        tenant_id: profile.tenant_id,
        invoice_id: resolvedInvoiceId,
        subscription_id: resolvedSubscriptionId,
        amount: resolvedAmount,
        currency: body.currency || "KES",
        user_bank_name: body.userBankName,
        user_account_name: body.userAccountName,
        user_account_number: body.userAccountNumber,
        recipient_bank_name: bankAccount.bank_name,
        recipient_account_name: bankAccount.account_name,
        recipient_account_number: bankAccount.account_number,
        recipient_swift_code: bankAccount.swift_code,
        status: "instructions_sent",
        created_by: user.id,
      })
      .select()
      .single();

    if (transferError || !transferRequest) {
      throw transferError || new Error("Failed to create transfer request");
    }

    // Send email with payment instructions
    try {
      const emailResult = await supabase.functions.invoke("send-email", {
        body: {
          to: user.email,
          subject: `Bank Transfer Payment Instructions - ${escapeHtml(transferRequest.reference_number)}`,
          html: `
            <h2>Bank Transfer Payment Instructions</h2>
            <p>Thank you for choosing bank transfer as your payment method.</p>
            
            <h3>Payment Details:</h3>
            <table style="border-collapse: collapse; width: 100%; max-width: 500px;">
              <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Amount:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(resolvedAmount.toLocaleString())} ${escapeHtml(body.currency || "KES")}</td></tr>
              <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Reference Number:</strong></td><td style="padding: 8px; border: 1px solid #ddd;"><strong>${escapeHtml(transferRequest.reference_number)}</strong></td></tr>
            </table>
            
            <h3>Transfer To:</h3>
            <table style="border-collapse: collapse; width: 100%; max-width: 500px;">
              <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Bank Name:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(bankAccount.bank_name)}</td></tr>
              <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Account Name:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(bankAccount.account_name)}</td></tr>
              <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Account Number:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(bankAccount.account_number)}</td></tr>
              ${bankAccount.swift_code ? `<tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>SWIFT Code:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${escapeHtml(bankAccount.swift_code)}</td></tr>` : ""}
            </table>
            
            <div style="background-color: #f0f9ff; border-left: 4px solid #3b82f6; padding: 12px; margin: 20px 0;">
              <p><strong>Important:</strong> Please use <strong>${escapeHtml(transferRequest.reference_number)}</strong> as your payment reference when making the transfer.</p>
            </div>
            
            <p>${escapeHtml(bankAccount.payment_instructions || "Your payment will be verified within 1-2 business days after we receive the transfer.")}</p>
            
            <p>If you have any questions, please contact our support team.</p>
          `,
        },
      });

      if (emailResult.error) {
        console.error("Email sending failed:", emailResult.error);
      }
    } catch (emailError) {
      console.error("Email error:", emailError);
      // Don't fail the request if email fails
    }

    return new Response(
      JSON.stringify({
        success: true,
        transferRequest: {
          id: transferRequest.id,
          reference_number: transferRequest.reference_number,
          amount: transferRequest.amount,
          currency: transferRequest.currency,
          bank_details: {
            bank_name: bankAccount.bank_name,
            account_name: bankAccount.account_name,
            account_number: bankAccount.account_number,
            swift_code: bankAccount.swift_code,
          },
          expires_at: transferRequest.expires_at,
        },
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Bank transfer error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
