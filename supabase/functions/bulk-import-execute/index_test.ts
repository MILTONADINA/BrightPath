// Regression tests for the "staff bulk import is dead" bug.
//
// ROOT CAUSE: `staff.user_id` is a NOT-NULL, @unique FK to public.users(id)
// (Prisma model `public_users`, `@@map("users")`, onDelete Cascade). That table
// is separate from auth.users and profiles and was NEVER populated for the
// newly-created auth account, so every `staff` insert violated the FK. The
// per-row catch swallowed the error and tallied it as `failed`, leaving the
// whole staff import path silently dead (created stayed 0).
//
// THE FIX: mirror the account into public.users (id = auth user id, supplying
// the NOT-NULL email/first_name/last_name) BEFORE inserting the staff row.
// Rollback semantics are behavior-tested separately in
// `_shared/provisioning-rollback_test.ts`; source-grepping an error branch
// cannot prove that resolved Supabase `{ error }` results are handled.
//
// A true DB-backed end-to-end run needs a live Supabase; the static assertions
// below lock in that this function WIRES the fix (every one fails against the
// pre-fix source, which never touched public.users), mirroring the sibling
// create-invitation/index_test.ts contract.
//
// Run: deno test --allow-read \
//   supabase/functions/bulk-import-execute/index_test.ts
import {
  assert,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

// Isolate the importStaff function body so we assert ordering WITHIN it (not,
// e.g., an unrelated users reference elsewhere in the file).
const staffFnStart = src.indexOf("async function importStaff(");
const staffFnEnd = src.indexOf("async function importParent(");
assert(
  staffFnStart >= 0 && staffFnEnd > staffFnStart,
  "importStaff function must exist",
);
const importStaffSrc = src.slice(staffFnStart, staffFnEnd);

Deno.test("importStaff mirrors the account into public.users", () => {
  // The pre-fix source never wrote to public.users, so the staff FK was always
  // violated. The fix must insert into `users`.
  assert(
    /\.from\("users"\)\s*\.insert\(/.test(importStaffSrc),
    "importStaff must insert the account into public.users",
  );
});

Deno.test("public.users mirror uses the auth user id and NOT-NULL columns", () => {
  const insertIdx = importStaffSrc.search(/\.from\("users"\)\s*\.insert\(/);
  assert(insertIdx >= 0, "users insert must exist");
  const insertBlock = importStaffSrc.slice(insertIdx, insertIdx + 400);
  // id must be the auth user id so the staff.user_id FK resolves.
  assert(
    /id:\s*authUser\.user\.id/.test(insertBlock),
    "users.id must be the newly-created auth user id",
  );
  // public.users NOT-NULL columns without a default: email/first_name/last_name.
  assert(insertBlock.includes("email"), "users insert must supply email");
  assert(
    insertBlock.includes("first_name"),
    "users insert must supply the NOT-NULL first_name",
  );
  assert(
    insertBlock.includes("last_name"),
    "users insert must supply the NOT-NULL last_name",
  );
});

Deno.test("public.users mirror is written BEFORE the staff insert", () => {
  const usersIdx = importStaffSrc.search(/\.from\("users"\)\s*\.insert\(/);
  const staffIdx = importStaffSrc.search(/\.from\("staff"\)\s*\.insert\(/);
  assert(usersIdx >= 0 && staffIdx >= 0, "both inserts must exist");
  assert(
    usersIdx < staffIdx,
    "the public.users mirror must precede the staff insert (FK dependency)",
  );
});

Deno.test("first_name never resorts to null (NOT-NULL column)", () => {
  // resolvePersonName may return firstName=null for a last-name-only row; the
  // fix must fall back so the NOT-NULL first_name column is always satisfied.
  assertFalse(
    /first_name:\s*firstName\s*,/.test(importStaffSrc),
    "first_name must have a non-null fallback (firstName ?? fullName)",
  );
  assert(
    /first_name:\s*firstName\s*\?\?\s*fullName/.test(importStaffSrc),
    "first_name must fall back to the display name",
  );
});

Deno.test("import audit write targets the real audit_logs table", () => {
  // There is no `import_logs` table — the prior write silently dropped. The fix
  // redirects the audit insert to the canonical `audit_logs` table.
  assertFalse(
    /\.from\("import_logs"\)/.test(src),
    "must not write to the non-existent import_logs table",
  );
  assert(
    /\.from\("audit_logs"\)\s*\.insert\(/.test(src),
    "import audit must write to the audit_logs table",
  );
});

Deno.test("audit_logs insert supplies every NOT-NULL column", () => {
  const idx = src.search(/\.from\("audit_logs"\)\s*\.insert\(/);
  assert(idx >= 0, "audit_logs insert must exist");
  const block = src.slice(idx, idx + 500);
  // action / resource_type / status are NOT-NULL on audit_logs.
  assert(/action:\s*"bulk_import"/.test(block), "must supply action");
  assert(/resource_type:\s*type/.test(block), "must supply resource_type");
  assert(
    /status:\s*results\.failed\s*===\s*0/.test(block),
    "must supply a success/partial status derived from the tally",
  );
  // The per-import tally is carried in the `changes` JSON column.
  assert(
    /changes:\s*\{/.test(block),
    "must carry the import tally in the changes JSON column",
  );
});

Deno.test("the staff insert writes an explicit employment_status, never the table's probation default", () => {
  // The column default 'probation' recorded an employment fact nobody approved
  // (FR-001, BP-EMPLOYMENT-CHANGE-001); the follow-up migration drops it, so an
  // insert that omits the status would also fail NOT NULL.
  const staffInsertIdx = importStaffSrc.search(/\.from\("staff"\)\s*\.insert\(/);
  assert(staffInsertIdx >= 0, "the staff insert must exist");
  const block = importStaffSrc.slice(staffInsertIdx, staffInsertIdx + 1200);
  assert(
    /employment_status:\s*"active"/.test(block),
    "the staff insert must set employment_status explicitly",
  );
});
