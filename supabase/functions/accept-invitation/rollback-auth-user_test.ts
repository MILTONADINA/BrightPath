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

Deno.test("handler routes both normal and catch cleanup through the checked helper", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(
    src.match(/deleteCreatedAuthUser\(/g)?.length,
    2,
    "local compensation and outer retry must both inspect Auth deletion",
  );
  assertEquals(
    src.includes("deleteUser(createdNewUserId).catch"),
    false,
    "the resolved-error-swallowing rollback must not return",
  );
});
