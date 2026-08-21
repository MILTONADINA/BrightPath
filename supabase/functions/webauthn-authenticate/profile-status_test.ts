import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const sources = await Promise.all([
  "../webauthn-authenticate/index.ts",
  "../webauthn-register/index.ts",
  "../webauthn-verify/index.ts",
  "../webauthn-verify-auth/index.ts",
].map((path) => Deno.readTextFile(new URL(path, import.meta.url))));

Deno.test("every passkey ceremony rejects a disabled profile", () => {
  for (const source of sources) {
    assert(source.includes("isDisabledProfileStatus"));
    assert(source.includes('error: "Account is not active"'));
  }
});

Deno.test("registration and authentication option reads surface resolved query errors", () => {
  const [authenticate, register, , verifyAuth] = sources;
  assert(authenticate.includes("error: profileError"));
  assert(register.includes("error: profileError"));
  assert(register.includes("error: credentialsError"));
  assert(register.includes("if (credentialsError)"));
  assert(verifyAuth.includes("if (credError)"));
  assert(
    verifyAuth.indexOf("if (credError)") <
      verifyAuth.indexOf("if (!storedCred)"),
  );
});
