import { createDecipheriv, pbkdf2Sync } from "node:crypto";
import { Buffer } from "node:buffer";
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { encryptForBackend } from "./backend-encryption.ts";

Deno.test("REGRESSION: edge ciphertext decrypts with the canonical backend contract", async () => {
  const passphrase = "brightpath-test-key-that-is-at-least-32-characters";
  const plaintext = "tagged-provider-secret";
  const packed = Buffer.from(
    await encryptForBackend(
      plaintext,
      passphrase,
      Uint8Array.from({ length: 16 }, (_, index) => index + 1),
    ),
    "base64",
  );
  const key = pbkdf2Sync(
    passphrase,
    "brightpath-aes256-salt",
    100_000,
    32,
    "sha256",
  );
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    packed.subarray(0, 16),
    {
      authTagLength: 16,
    },
  );
  decipher.setAuthTag(packed.subarray(16, 32));
  const decrypted = Buffer.concat([
    decipher.update(packed.subarray(32)),
    decipher.final(),
  ]).toString("utf8");
  assertEquals(decrypted, plaintext);
});

Deno.test("store handler uses only the backend-compatible encryptor", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(source.includes("encryptForBackend("), true);
  assertEquals(source.includes("async function encrypt("), false);
  assertEquals(source.includes("new Uint8Array(12)"), false);
});
