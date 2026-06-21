// Tests for findUserByEmail — the supported v2 replacement for the
// non-existent admin.getUserByEmail() that previously 500'd every request.
//
// Run: deno test supabase/functions/accept-invitation/find-user-by-email_test.ts
import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  findUserByEmail,
  type AdminUser,
  type ListUsersFn,
} from "./find-user-by-email.ts";

const PER_PAGE = 200;

// Build a lister backed by an in-memory directory that paginates like
// supabase-js admin.listUsers (page is 1-based; nextPage null when exhausted).
function makeLister(users: AdminUser[]): { fn: ListUsersFn; calls: number } {
  const state = { calls: 0 };
  const fn: ListUsersFn = ({ page, perPage }) => {
    state.calls++;
    const start = (page - 1) * perPage;
    const slice = users.slice(start, start + perPage);
    const hasNext = start + perPage < users.length;
    return Promise.resolve({
      data: { users: slice, nextPage: hasNext ? page + 1 : null },
      error: null,
    });
  };
  return { fn, calls: state.calls } as unknown as {
    fn: ListUsersFn;
    calls: number;
  };
}

Deno.test("findUserByEmail returns the matching account (case-insensitive)", async () => {
  const { fn } = makeLister([
    { id: "id-1", email: "alice@example.com" },
    { id: "id-2", email: "Invitee@Example.com" },
  ]);
  const found = await findUserByEmail(fn, "invitee@example.com");
  assertEquals(found?.id, "id-2");
});

Deno.test("findUserByEmail returns null when no account matches", async () => {
  const { fn } = makeLister([{ id: "id-1", email: "alice@example.com" }]);
  const found = await findUserByEmail(fn, "nobody@example.com");
  assertEquals(found, null);
});

Deno.test("findUserByEmail paginates past the first full page", async () => {
  // Fill exactly one full page, then put the target on page 2.
  const firstPage: AdminUser[] = Array.from({ length: PER_PAGE }, (_, i) => ({
    id: `bulk-${i}`,
    email: `bulk-${i}@example.com`,
  }));
  const users = [...firstPage, { id: "target", email: "target@example.com" }];
  const { fn } = makeLister(users);
  const found = await findUserByEmail(fn, "target@example.com");
  assertEquals(found?.id, "target");
});

Deno.test("findUserByEmail throws when listUsers reports an error", async () => {
  const fn: ListUsersFn = () =>
    Promise.resolve({ data: null, error: { message: "boom" } });
  await assertRejects(
    () => findUserByEmail(fn, "x@example.com"),
    Error,
    "Failed to list users: boom",
  );
});

Deno.test("findUserByEmail handles null/empty emails on stored users", async () => {
  const { fn } = makeLister([
    { id: "id-1", email: null },
    { id: "id-2", email: "match@example.com" },
  ]);
  const found = await findUserByEmail(fn, "match@example.com");
  assertEquals(found?.id, "id-2");
});

Deno.test("findUserByEmail returns null for an empty query", async () => {
  const { fn } = makeLister([{ id: "id-1", email: "alice@example.com" }]);
  const found = await findUserByEmail(fn, "   ");
  assertEquals(found, null);
});
