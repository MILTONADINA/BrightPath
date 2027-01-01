import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { withoutHeldGuardianContacts } from "./guardian-hold.ts";

const student = { id: "s", guardian_phone: "1", guardian_email: "a@b.test" };

function reader(data: unknown[] | null, error: unknown = null) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    in: () => chain,
    limit: () => Promise.resolve({ data, error }),
  };
  return { from: () => chain };
}

Deno.test("guardian hold drops the address typed on the learner", async () => {
  const stripped = { id: "s", guardian_phone: null, guardian_email: null };
  for (
    const db of [reader([{ id: "c" }]), reader(null, { message: "x" })]
  ) {
    assertEquals(
      await withoutHeldGuardianContacts(db, "t", student),
      stripped,
    );
  }
  assertEquals(await withoutHeldGuardianContacts(reader([]), "t", student), student);
});
