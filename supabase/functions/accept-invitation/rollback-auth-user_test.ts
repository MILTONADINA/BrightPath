import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { deleteCreatedAuthUser } from "./rollback-auth-user.ts";

function fakeClient(error: { message: string } | null = null) {
  const deleted: string[] = [];
  return {
    deleted,
    client: {
      auth: {
        admin: {
          deleteUser(userId: string) {
            deleted.push(userId);
            return Promise.resolve({ error });
          },
        },
      },
    },
  };
}

Deno.test("confirmed Auth deletion completes invitation compensation", async () => {
  const fake = fakeClient();
  await deleteCreatedAuthUser(fake.client, "user-1");
  assertEquals(fake.deleted, ["user-1"]);
});

Deno.test("resolved Auth deletion { error } is never swallowed", async () => {
  const fake = fakeClient({ message: "auth service unavailable" });
  await assertRejects(
    () => deleteCreatedAuthUser(fake.client, "user-1"),
    Error,
    "Invitation auth-user rollback failed for user-1",
  );
});

Deno.test("retired handler cannot create an auth user that needs compensation", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.includes('retiredEdgeResponse(req, "/onboarding/invitation/accept")'),
    true,
    "identity acceptance now runs only through the transactional backend",
  );
  assertEquals(
    src.includes("createUser(") || src.includes("deleteUser("),
    false,
    "the retired edge handler must perform no auth mutation",
  );
});
