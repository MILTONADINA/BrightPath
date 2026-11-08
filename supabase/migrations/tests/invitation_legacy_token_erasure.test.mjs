import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// OWNER-INVITE-001 gate round (PR #435): after every 2026-11-08 invitation
// migration has run, no legacy credential may survive in any status. The
// keyed-hash decision means an unkeyed SHA-256 of a raw token is not an
// acceptable at-rest form either, so the test also rejects that digest.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(thisDirectory, "..");

const sha256 = (value) =>
  createHash("sha256").update(value, "utf8").digest("hex");

const pendingRaw = "a".repeat(32) + "b".repeat(32);
const otherPendingRaw = "c".repeat(32) + "d".repeat(32);
const acceptedRaw = "accepted-token-value";
const cancelledRaw = "cancelled-token-value";
const expiredRaw = "expired-token-value";
const rawTokens = [pendingRaw, otherPendingRaw, acceptedRaw, cancelledRaw, expiredRaw];

test("OWNER-INVITE-001: every legacy invitation credential is erased after the 2026-11-08 migrations", async () => {
  const names = (await readdir(migrationsDirectory))
    .filter((name) => /^202611081[23]\d{4}_.*invitation.*\.sql$/.test(name))
    .sort();
  assert.ok(names.length >= 1, "expected the 2026-11-08 invitation migrations");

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
         ('pending-legacy', 't1', 'a@school.test', 'pending', $1, $6),
         ('pending-legacy-2', 't1', 'b@school.test', 'pending', $2, $6),
         ('accepted-row', 't1', 'c@school.test', 'accepted', $3, $6),
         ('cancelled-row', 't1', 'd@school.test', 'cancelled', $4, $6),
         ('expired-row', 't1', 'e@school.test', 'expired', $5, $6)`,
      [...rawTokens, future],
    );

    for (const name of names) {
      await database.exec(
        await readFile(join(migrationsDirectory, name), "utf8"),
      );
    }

    const { rows } = await database.query(
      `SELECT id, status, invitation_token FROM user_invitations_v2 ORDER BY id`,
    );
    for (const row of rows) {
      for (const raw of rawTokens) {
        assert.notEqual(row.invitation_token, raw, `${row.id} still stores a raw token`);
        assert.notEqual(
          row.invitation_token,
          sha256(raw),
          `${row.id} stores an unkeyed SHA-256 digest`,
        );
      }
    }
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
    assert.equal(byId["pending-legacy"].status, "expired");
    assert.equal(byId["pending-legacy-2"].status, "expired");
    assert.equal(byId["accepted-row"].status, "accepted");
    assert.equal(byId["cancelled-row"].status, "cancelled");
    assert.equal(byId["expired-row"].status, "expired");
  } finally {
    await database.close();
  }
});
