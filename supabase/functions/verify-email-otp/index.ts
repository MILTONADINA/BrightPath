// Edge Function: Verify Email OTP
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  createSupabaseIdentifierLockStore,
  IdentifierRateLimitError,
  reserveRateLimitedAction,
} from "../_shared/identifier-rate-limit.ts";
import {
  requireFailedAttemptCount,
  requireOtpLookup,
  requireVerifyAttemptReservation,
  VerifyOtpIntegrityError,
} from "./integrity.ts";
import { verifyWindowStartIso } from "./rate-limit.ts";
import {
  completeOtpVerificationReceipt,
  findOtpVerificationReceipt,
  type OtpVerificationReceipt,
  OtpVerificationReceiptError,
  type OtpVerificationReceiptPayload,
  type ReceiptOtpRow,
  reconcileOtpVerification,
  reserveOtpVerificationReceipt,
} from "./verification-receipt.ts";

interface VerifyEmailOtpDependencies {
  // deno-lint-ignore no-explicit-any
  createClient: (url: string, key: string) => any;
  reserveAction: typeof reserveRateLimitedAction;
}

const DEFAULT_DEPENDENCIES: VerifyEmailOtpDependencies = {
  createClient,
  reserveAction: reserveRateLimitedAction,
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
interface ReceiptQueryResult {
  data: unknown;
  error: { message?: string } | null;
}
interface ReceiptQuery extends PromiseLike<ReceiptQueryResult> {
  select(columns: string): ReceiptQuery;
  eq(column: string, value: unknown): ReceiptQuery;
  gt(column: string, value: unknown): ReceiptQuery;
  update(values: Record<string, unknown>): ReceiptQuery;
  maybeSingle(): PromiseLike<ReceiptQueryResult>;
}
interface ReceiptDatabase {
  from(table: string): ReceiptQuery;
}

async function loadReceiptOtp(
  db: ReceiptDatabase,
  payload: OtpVerificationReceiptPayload,
) {
  const result = await db
    .from("email_otps")
    .select("id, used, expires_at")
    .eq("id", payload.verification_id)
    .eq("email", payload.email)
    .eq("otp", payload.otp_hash)
    .maybeSingle();
  return requireOtpLookup<ReceiptOtpRow>({
    data: result.data as ReceiptOtpRow | null,
    error: result.error,
  });
}

async function finishReceiptVerification(
  db: ReceiptDatabase,
  receipt: OtpVerificationReceipt,
  nowMs: number,
): Promise<"verified" | "expired"> {
  return await reconcileOtpVerification({
    receipt,
    nowMs,
    loadOtp: () => loadReceiptOtp(db, receipt.payload),
    consumeOtp: async (otp, nowIso) => {
      const result = await db
        .from("email_otps")
        .update({ used: true })
        .eq("id", otp.id)
        .eq("email", receipt.payload.email)
        .eq("otp", receipt.payload.otp_hash)
        .eq("used", false)
        .gt("expires_at", nowIso)
        .select("id");
      if (result.error) {
        throw new VerifyOtpIntegrityError(
          "otp_consume_failed",
          result.error.message ?? "OTP consume failed",
        );
      }
      return (result.data as Array<{ id?: string }> | null)?.length === 1;
    },
    complete: () => completeOtpVerificationReceipt({ db, receipt }),
  });
}

export async function handleVerifyEmailOtp(
  req: Request,
  dependencies: VerifyEmailOtpDependencies = DEFAULT_DEPENDENCIES,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const apiKey = req.headers.get("apikey");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "Missing API key" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const body = await req.json();
    const { email, otp } = body;
    const verificationId = String(body.verification_id ?? "");
    const operationId = String(
      body.operation_id ?? req.headers.get("x-idempotency-key") ?? "",
    );

    if (!email || !otp || !verificationId || !operationId) {
      return new Response(
        JSON.stringify({
          error: "Missing email, OTP, verification_id, or operation_id",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    if (!UUID_PATTERN.test(verificationId) || !UUID_PATTERN.test(operationId)) {
      return new Response(
        JSON.stringify({ error: "Invalid operation identity" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(String(otp)),
    );
    const otpHash = [...new Uint8Array(hashBuffer)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = dependencies.createClient(supabaseUrl, supabaseServiceKey);
    const nowMs = Date.now();
    const receiptPayload: OtpVerificationReceiptPayload = {
      kind: "email_otp_verification_v1",
      operation_id: operationId,
      verification_id: verificationId,
      email: normalizedEmail,
      otp_hash: otpHash,
    };

    // An exact client retry reconciles before consuming another guess slot.
    // A changed operation/code for this OTP receives a receipt conflict.
    const existingReceipt = await findOtpVerificationReceipt({
      db: supabase,
      payload: receiptPayload,
      nowMs,
    });
    if (existingReceipt) {
      const replay = await finishReceiptVerification(
        supabase,
        existingReceipt,
        nowMs,
      );
      if (replay === "expired") {
        return new Response(
          JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
          {
            status: 400,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      return new Response(JSON.stringify({ success: true, verified: true }), {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    // --- R8-23 / R8-34: REAL per-identifier rate limiting on the verify path. ---
    // A 6-digit OTP valid for 10 minutes is brute-forceable, so count recent
    // FAILED verify attempts for this email and lock out once the cap is hit.
    // Attempts are recorded in `login_attempts` (RLS insert WITH CHECK (true)),
    // mirroring the send-email-otp "count rows in a window" approach.
    const attemptSlot = await dependencies.reserveAction({
      store: createSupabaseIdentifierLockStore(supabase),
      namespace: "email-otp-verify",
      identifier: normalizedEmail,
      limit: 10,
      count: async () =>
        requireFailedAttemptCount(
          await supabase
            .from("login_attempts")
            .select("*", { count: "exact", head: true })
            .eq("email", normalizedEmail)
            .eq("success", false)
            .eq("failure_reason", "email_otp_verify")
            .gte("created_at", verifyWindowStartIso()),
        ),
      // Persist the failed-attempt slot only after the atomic counter admits
      // this ticket. The OTP lookup happens only after both durable records exist.
      reserve: async () =>
        requireVerifyAttemptReservation(
          await supabase
            .from("login_attempts")
            .insert({
              email: normalizedEmail,
              ip_address: clientIp,
              user_agent: req.headers.get("user-agent"),
              success: false,
              failure_reason: "email_otp_verify",
            })
            .select("id")
            .single(),
        ),
    });

    if (!attemptSlot.allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Too many verification attempts. Please try again later.",
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Wrong, expired, or legacy-consumed credentials cannot create a receipt.
    // The durable rate-limit attempt above remains charged in every case.
    const otpRecord = await loadReceiptOtp(supabase, receiptPayload);
    if (
      !otpRecord || otpRecord.used || Date.parse(otpRecord.expires_at) <= nowMs
    ) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const receipt = await reserveOtpVerificationReceipt({
      db: supabase,
      payload: receiptPayload,
      nowMs,
    });
    const verification = await finishReceiptVerification(
      supabase,
      receipt,
      nowMs,
    );
    if (verification === "expired") {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid or expired OTP" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Reclassify the exact reserved rate-limit row; receipt completion already
    // makes a response-loss retry truthful even if this audit update is lost.
    const successAudit = await supabase
      .from("login_attempts")
      .update({ success: true })
      .eq("id", attemptSlot.value)
      .eq("email", normalizedEmail)
      .eq("success", false)
      .eq("failure_reason", "email_otp_verify")
      .select("id")
      .maybeSingle();
    if (successAudit.error || successAudit.data?.id !== attemptSlot.value) {
      console.error(
        "verify-email-otp: failed to mark reserved attempt successful",
        attemptSlot.value,
      );
    }

    return new Response(JSON.stringify({ success: true, verified: true }), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    const status = error instanceof OtpVerificationReceiptError
      ? error.code === "conflict" ? 409 : error.code === "expired" ? 400 : 503
      : error instanceof VerifyOtpIntegrityError ||
          error instanceof IdentifierRateLimitError
      ? 503
      : 500;
    return new Response(
      JSON.stringify({ error: "Verification failed" }),
      {
        status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
}

if (import.meta.main) serve((req) => handleVerifyEmailOtp(req));
