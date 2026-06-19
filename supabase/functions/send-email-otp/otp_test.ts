// Regression test for R21-03 (CWE-338 / OWASP ASVS V6.3.1): the email-
// verification OTP MUST be generated with a cryptographically secure RNG
// (crypto.getRandomValues), NOT Math.random(). The OTP is a live auth credential
// (hashed into `email_otps`, consumed by verify-email-otp), so predictable
// randomness is a real control weakness.
//
// Two layers, mirroring the R7-13 bulk-import CSPRNG guard:
//   1. Behavioural: generateNumericOtp() produces a uniform, in-range, full
//      6-digit code.
//   2. Source-scan: the runtime files use crypto.getRandomValues and never call
//      Math.random() — so any regression that reintroduces it fails here.
//
// Run: deno test supabase/functions/send-email-otp/otp_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { generateNumericOtp, OTP_MIN, OTP_RANGE } from "./otp.ts";

Deno.test("R21-03: OTP is always a full 6 digits with no leading zero", () => {
  for (let i = 0; i < 5000; i++) {
    const otp = generateNumericOtp();
    assertEquals(otp.length, 6, `expected 6 digits, got "${otp}"`);
    assert(
      /^[1-9]\d{5}$/.test(otp),
      `not a 6-digit no-leading-zero code: "${otp}"`,
    );
  }
});

Deno.test("R21-03: OTP is within the inclusive 100000..999999 range", () => {
  const min = OTP_MIN;
  const max = OTP_MIN + OTP_RANGE - 1;
  assertEquals(min, 100000);
  assertEquals(max, 999999);
  for (let i = 0; i < 5000; i++) {
    const n = Number(generateNumericOtp());
    assert(n >= min && n <= max, `${n} out of range`);
  }
});

Deno.test("R21-03: OTP is non-degenerate (CSPRNG, not a constant) and reasonably spread", () => {
  // A trivially-broken or stuck generator would collapse to a few values; a
  // working CSPRNG over a 900k space yields almost all-distinct draws.
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) seen.add(generateNumericOtp());
  // Allow a tiny margin for the birthday-paradox collision in 900k space.
  assert(
    seen.size > 1950,
    `suspiciously low entropy: only ${seen.size} unique of 2000`,
  );
});

Deno.test("R21-03: send-email-otp uses crypto.getRandomValues, never Math.random()", async () => {
  const dir = new URL(".", import.meta.url).pathname;
  const otpSrc = await Deno.readTextFile(`${dir}otp.ts`);
  const indexSrc = await Deno.readTextFile(`${dir}index.ts`);

  assert(
    otpSrc.includes("crypto.getRandomValues"),
    "otp.ts must generate the OTP with a CSPRNG (crypto.getRandomValues)",
  );
  // The only mentions of Math.random in these files are explanatory comments;
  // there must be no actual call `Math.random(`.
  assertFalse(
    /Math\.random\s*\(/.test(otpSrc),
    "otp.ts must not call Math.random() for the OTP",
  );
  assertFalse(
    /Math\.random\s*\(/.test(indexSrc),
    "send-email-otp/index.ts must not call Math.random() for any security material",
  );
});
