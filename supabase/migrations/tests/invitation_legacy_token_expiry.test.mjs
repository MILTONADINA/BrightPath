import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  thisDirectory,
  "..",
  "20261108121000_expire_legacy_pending_invitation_tokens.sql",
);

// Mirrors backend/src/onboarding/invitation-token.helper.ts hashInvitationToken.
const digest = (token) =>
  createHash("sha256").update(token, "utf8").digest("hex");

const legacyRawToken = "a".repeat(32) + "b".repeat(32);
const otherRawToken = "c".repeat(32) + "d".repeat(32);

test("OWNER-INVITE-001: legacy pending raw tokens are expired and erased to digests", async () => {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE TABLE user_invitations_v2 (
        id text PRIMARY KEY,
        tenant_id text NOT NULL,
        email text,
        status varchar(50) NOT NULL DEFAULT 'pending',
        invitation_token varchar(255) NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL,
        accepted_at timestamptz,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);
    const future = "2026-11-20T00:00:00Z";
    await database.query(
      `INSERT INTO user_invitations_v2 (id, tenant_id, email, status, invitation_token, expires_at)
       VALUES
         ('pending-legacy', 't1', 'a@school.test', 'pending', $1, $3),
         ('pending-legacy-2', 't1', 'b@school.test', 'pending', $2, $3),
         ('accepted-row', 't1', 'c@school.test', 'accepted', 'accepted-token-value', $3),
         ('cancelled-row', 't1', 'd@school.test', 'cancelled', 'cancelled-token-value', $3)`,
      [legacyRawToken, otherRawToken, future],
    );

    await database.exec(await readFile(migrationPath, "utf8"));

    const { rows } = await database.query(
      `SELECT id, status, invitation_token FROM user_invitations_v2 ORDER BY id`,
    );
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));

    assert.equal(byId["pending-legacy"].status, "expired");
    assert.equal(byId["pending-legacy"].invitation_token, digest(legacyRawToken));
    assert.notEqual(byId["pending-legacy"].invitation_token, legacyRawToken);
    assert.equal(byId["pending-legacy-2"].status, "expired");
    assert.equal(byId["pending-legacy-2"].invitation_token, digest(otherRawToken));

    assert.equal(byId["accepted-row"].status, "accepted");
    assert.equal(byId["accepted-row"].invitation_token, "accepted-token-value");
    assert.equal(byId["cancelled-row"].status, "cancelled");
    assert.equal(byId["cancelled-row"].invitation_token, "cancelled-token-value");

    const leftover = await database.query(
      `SELECT count(*)::int AS n FROM user_invitations_v2 WHERE status = 'pending'`,
    );
    assert.equal(leftover.rows[0].n, 0);
  } finally {
    await database.close();
  }
});
