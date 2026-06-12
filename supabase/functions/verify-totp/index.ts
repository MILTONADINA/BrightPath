// Edge Function: Verify TOTP (Time-based One-Time Password)
// Validates 2FA codes against user's stored secret
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { decode as base32Decode } from "https://deno.land/std@0.220.0/encoding/base32.ts";

// Allowed origins for CORS - configure via environment or use defaults
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "").split(",").filter(Boolean);
const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://brightpath.app",
  "https://schoolhub.africa"
];
const allowedOrigins = ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS : DEFAULT_ORIGINS;

function getCorsHeaders(origin: string | null): Record<string, string> {
  const isAllowed = origin && (allowedOrigins.includes(origin) || allowedOrigins.includes("*"));
  return {
    "Access-Control-Allow-Origin": isAllowed && origin ? origin : allowedOrigins[0] || "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

interface TOTPRequest {
  code: string;
  // NOTE: the TOTP secret is NEVER accepted from the client. It is always
  // derived server-side from the authenticated user's stored MFA record,
  // keyed by the JWT user.id. Trusting a client-supplied secret would let any
  // caller forge a matching code and bypass MFA entirely.
}

serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);
  
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Verify authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ valid: false, message: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Parse request — only the code is read from the body; the secret is
    // resolved server-side below (any client-supplied secret is ignored).
    const body: TOTPRequest = await req.json();
    const { code } = body;

    if (!code || code.length !== 6 || !/^\d{6}$/.test(code)) {
      return new Response(
        JSON.stringify({ valid: false, message: "Invalid code format" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Initialize Supabase client with service role for querying user data
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user from JWT
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ valid: false, message: "Invalid session" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Always derive the secret server-side from the authenticated user's
    // stored MFA record. The secret is NEVER taken from the request body.
    let secretToVerify: string | null = null;

    // Canonical source: user_mfa, keyed by the JWT user.id. Only an enabled
    // TOTP method is trusted. secret_encrypted may hold a base32 plaintext
    // secret (legacy) usable directly here; backend-encrypted ciphertext is
    // not base32-decodable in this runtime, so verifyTOTPAsync will reject it.
    const { data: mfa } = await supabase
      .from("user_mfa")
      .select("secret_encrypted")
      .eq("user_id", user.id)
      .eq("method", "totp")
      .eq("is_enabled", true)
      .maybeSingle();

    if (mfa?.secret_encrypted) {
      secretToVerify = mfa.secret_encrypted;
    }

    // Legacy fallback: profiles table (pre-user_mfa installs).
    if (!secretToVerify) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("two_factor_secret, two_factor_enabled")
        .eq("id", user.id)
        .single();

      if (profile?.two_factor_enabled && profile?.two_factor_secret) {
        secretToVerify = profile.two_factor_secret;
      }
    }

    if (!secretToVerify) {
      return new Response(
        JSON.stringify({ valid: false, message: "No 2FA secret found" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Verify TOTP code using proper crypto
    const isValid = await verifyTOTPAsync(code, secretToVerify);

    // Log the verification attempt
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "totp_verification",
      resource_type: "auth",
      status: isValid ? "success" : "failed",
      ip_address: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown",
      user_agent: req.headers.get("user-agent"),
    }).catch(() => {}); // Don't fail on audit log errors

    if (isValid) {
      return new Response(
        JSON.stringify({ valid: true, message: "Code verified successfully" }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else {
      return new Response(
        JSON.stringify({ valid: false, message: "Invalid verification code" }),
        {
          status: 200, // Return 200 even for invalid codes to prevent timing attacks
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }
  } catch (error) {
    console.error("TOTP verification error:", error);
    return new Response(
      JSON.stringify({ valid: false, message: "Verification service error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

/**
 * Verify a TOTP code against a secret using Web Crypto API
 * Implements RFC 6238 TOTP algorithm
 */
async function verifyTOTPAsync(code: string, secret: string): Promise<boolean> {
  const timeStep = 30; // seconds
  const now = Math.floor(Date.now() / 1000);
  
  // Check current time step and ±1 for clock drift tolerance
  for (const offset of [-1, 0, 1]) {
    const counter = Math.floor((now + offset * timeStep) / timeStep);
    const expectedCode = await generateTOTPAsync(secret, counter);
    if (expectedCode === code) {
      return true;
    }
  }
  
  return false;
}

/**
 * Generate a TOTP code for a given counter using Web Crypto API
 */
async function generateTOTPAsync(secret: string, counter: number): Promise<string> {
  try {
    // Decode base32 secret
    const keyBytes = base32Decode(secret.toUpperCase().replace(/\s/g, ""));
    
    // Convert counter to 8-byte buffer (big-endian)
    const counterBuffer = new ArrayBuffer(8);
    const counterView = new DataView(counterBuffer);
    counterView.setBigUint64(0, BigInt(counter), false);
    
    // Import key for HMAC-SHA1
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      new Uint8Array(keyBytes),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );
    
    // Sign with HMAC-SHA1
    const signature = await crypto.subtle.sign(
      "HMAC",
      cryptoKey,
      new Uint8Array(counterBuffer)
    );
    
    const hmac = new Uint8Array(signature);
    
    // Dynamic truncation (RFC 4226)
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    
    // Generate 6-digit code
    const otp = binary % 1000000;
    return otp.toString().padStart(6, "0");
  } catch (error) {
    console.error("TOTP generation error:", error);
    return ""; // Return empty string on error (won't match any valid code)
  }
}

