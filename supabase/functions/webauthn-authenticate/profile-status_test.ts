import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const sources = await Promise.all([
  "../webauthn-authenticate/index.ts",
  "../webauthn-register/index.ts",
  "../webauthn-verify/index.ts",
  "../webauthn-verify-auth/index.ts",
].map((path) => Deno.readTextFile(new URL(path, import.meta.url))));

Deno.test("authenticated passkey ceremonies enforce current principal state", () => {
  const [, register, verify, verifyAuth] = sources;
  assert(register.includes("resolveCallerTenant(req)"));
  assert(verify.includes("resolveCallerTenant(req)"));
  assert(verifyAuth.includes("isDisabledProfileStatus"));
  assert(verifyAuth.includes('error: "Account is not active"'));
});

Deno.test("pre-login options do not disclose unknown or disabled account state", () => {
  const [authenticate] = sources;
  assert(authenticate.includes("activeProfile"));
  assert(authenticate.includes("allowCredentials,"));
  assert(!authenticate.includes('error: "Account is not active"'));
});

Deno.test("registration and authentication option reads surface resolved query errors", () => {
  const [authenticate, register, , verifyAuth] = sources;
  assert(authenticate.includes("if (result.error) throw result.error"));
  assert(register.includes("if (credentialsError)"));
  assert(register.includes('error: "Credential lookup unavailable"'));
  assert(verifyAuth.includes("if (credError)"));
  assert(
    verifyAuth.indexOf("if (credError)") <
      verifyAuth.indexOf("if (!storedCred)"),
  );
});
