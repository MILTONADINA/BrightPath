// Regression + preservation tests for F1193: the legacy integration getter must
// never return provider secrets.
//
// Pre-fix, get-integration-credentials decrypted them into the response:
//     const { type, masked = false } = body;            // default: NOT masked
//     ...
//     decrypted[field] = masked ? `${"*".repeat(...)}...` : decryptedValue;
//     return ... JSON.stringify({ success: true, credentials: decrypted })
// so an allowlisted admin role could exfiltrate the tenant's M-Pesa
// consumer_secret + passkey, SMS/WhatsApp API key or SMTP password in plaintext,
// defeating the write-only-secret contract the NestJS settings path enforces
// (settings-comms-secrets.util.ts: safeApiKeyView / safeMpesaView).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/get-integration-credentials/credential-view_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  safeCredentialView,
  SECRET_COLUMNS,
  TABLE_MAP,
} from "./credential-view.ts";

// Secrets are tagged so any leak is unmistakable in a failure message and a
// wrong-source value cannot coincidentally pass.
const MPESA_ROW = {
  id: "mpesa-row-F1193",
  tenant_id: "tenant-F1193",
  shortcode: "174379",
  consumer_key: "public-consumer-key-F1193",
  consumer_secret: "LEAK-mpesa-consumer-secret-F1193",
  passkey: "LEAK-mpesa-passkey-F1193",
  environment: "sandbox",
};
const SMS_ROW = {
  id: "sms-row-F1193",
  tenant_id: "tenant-F1193",
  provider: "africastalking",
  sender_id: "BRIGHTPATH",
  is_active: true,
  api_key_encrypted: "LEAK-sms-api-key-F1193",
};
const WHATSAPP_ROW = {
  id: "wa-row-F1193",
  tenant_id: "tenant-F1193",
  provider: "meta",
  phone_number_id: "109876543210987",
  business_account_id: "biz-F1193",
  is_active: true,
  api_key_encrypted: "LEAK-whatsapp-token-F1193",
};
const EMAIL_ROW = {
  id: "email-row-F1193",
  tenant_id: "tenant-F1193",
  smtp_host: "smtp.example.test",
  smtp_port: 587,
  smtp_username: "mailer@example.test",
  smtp_password: "LEAK-smtp-password-F1193",
  from_email: "no-reply@example.test",
  use_tls: true,
};

const ALL_ROWS: [string, Record<string, unknown>][] = [
  ["mpesa", MPESA_ROW],
  ["sms", SMS_ROW],
  ["whatsapp", WHATSAPP_ROW],
  ["email", EMAIL_ROW],
];

// ---------------------------------------------------------------------------
// REGRESSION — no secret may survive the projection
// ---------------------------------------------------------------------------

Deno.test("REGRESSION F1193: no secret column or value survives the projection", () => {
  for (const [type, row] of ALL_ROWS) {
    const view = safeCredentialView(type, row);
    assert(view, `${type}: expected a view for a populated row`);
    const keys = Object.keys(view);
    assert(keys.length > 1, `${type}: projection returned nothing to check`);

    for (const secret of SECRET_COLUMNS[type]) {
      assertFalse(
        secret in view,
        `${type}: secret column ${secret} is still present`,
      );
    }
    const serialized = JSON.stringify(view);
    for (const value of Object.values(row)) {
      if (typeof value === "string" && value.startsWith("LEAK-")) {
        assertFalse(
          serialized.includes(value),
          `${type}: secret VALUE leaked into the response (${value})`,
        );
      }
    }
  }
});

Deno.test("REGRESSION F1193: an unknown type echoes no columns at all", () => {
  const view = safeCredentialView("stripe", {
    api_secret: "LEAK-unknown-type-secret",
  });
  assertEquals(view, { is_configured: false });
});

// ---------------------------------------------------------------------------
// PRESERVATION — the settings screen still gets everything it may see
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: non-secret metadata is preserved verbatim", () => {
  const mpesa = safeCredentialView("mpesa", MPESA_ROW)!;
  assertEquals(mpesa.shortcode, "174379");
  assertEquals(mpesa.consumer_key, "public-consumer-key-F1193");
  assertEquals(mpesa.environment, "sandbox");
  assertEquals(mpesa.tenant_id, "tenant-F1193");

  const wa = safeCredentialView("whatsapp", WHATSAPP_ROW)!;
  assertEquals(wa.phone_number_id, "109876543210987");
  assertEquals(wa.business_account_id, "biz-F1193");
  assertEquals(wa.is_active, true);

  const sms = safeCredentialView("sms", SMS_ROW)!;
  assertEquals(sms.provider, "africastalking");
  assertEquals(sms.sender_id, "BRIGHTPATH");

  const email = safeCredentialView("email", EMAIL_ROW)!;
  assertEquals(email.smtp_host, "smtp.example.test");
  assertEquals(email.smtp_port, 587);
  assertEquals(email.smtp_username, "mailer@example.test");
  assertEquals(email.use_tls, true);
});

Deno.test("PRESERVATION: is_configured mirrors the backend flag", () => {
  for (const [type, row] of ALL_ROWS) {
    assertEquals(
      safeCredentialView(type, row)!.is_configured,
      true,
      `${type}: a stored secret must report is_configured=true`,
    );
  }
  // M-Pesa keys off consumer_secret, exactly like safeMpesaView.
  assertEquals(
    safeCredentialView("mpesa", {
      ...MPESA_ROW,
      consumer_secret: null,
      passkey: null,
    })!.is_configured,
    false,
  );
  assertEquals(
    safeCredentialView("sms", { ...SMS_ROW, api_key_encrypted: null })!
      .is_configured,
    false,
  );
  assertEquals(
    safeCredentialView("email", { ...EMAIL_ROW, smtp_password: "" })!
      .is_configured,
    false,
  );
});

Deno.test("PRESERVATION: an unconfigured integration is still null, not an error", () => {
  assertEquals(safeCredentialView("mpesa", null), null);
});

Deno.test("PRESERVATION: the table map still resolves every supported type", () => {
  assertEquals(TABLE_MAP.mpesa, "mpesa_settings");
  assertEquals(TABLE_MAP.sms, "sms_settings");
  assertEquals(TABLE_MAP.whatsapp, "whatsapp_settings");
  assertEquals(TABLE_MAP.email, "email_settings");
});

// ---------------------------------------------------------------------------
// WIRING — the decryption path is gone from the entrypoint
// ---------------------------------------------------------------------------

Deno.test("WIRING: get-integration-credentials never decrypts anything", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  for (
    const banned of [
      /crypto\.subtle\.decrypt/,
      /function\s+decrypt\s*\(/,
      /await\s+decrypt\(/,
      /ENCRYPTION_KEY/,
      // the `masked = false` default and the `masked ? ... : decryptedValue`
      // ternary that returned the plaintext secret (comments may still explain
      // the removed behaviour, so match the CODE shapes)
      /masked\s*=\s*false/,
      /masked\s*\?/,
    ]
  ) {
    assertFalse(
      banned.test(src),
      `the secret-read path is still present (matched ${banned})`,
    );
  }
  assert(
    /safeCredentialView\(type,\s*data\)/.test(src),
    "the response must go through the redacted projection",
  );
  assert(
    /\.eq\("tenant_id",\s*caller\.tenantId\)/.test(src),
    "the settings read must stay scoped to the caller's own tenant",
  );
});
