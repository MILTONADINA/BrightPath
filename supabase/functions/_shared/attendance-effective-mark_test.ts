import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { withEffectiveMark } from "./attendance-effective-mark.ts";

const stored = { id: "entry-1", status: "absent", organization_id: "school-1" };

Deno.test("the highest correction version of the entry's school is the mark", () => {
  const read = withEffectiveMark({
    ...stored,
    attendance_entry_corrections: [
      { status: "late", version_no: 2, organization_id: "school-1" },
      { status: "present", version_no: 3, organization_id: "school-1" },
    ],
  });

  assertEquals(read, { ...stored, status: "present" });
});

Deno.test("an uncorrected mark is the stored one", () => {
  assertEquals(
    withEffectiveMark({ ...stored, attendance_entry_corrections: [] }),
    stored,
  );
});

Deno.test("another school's version never changes a mark", () => {
  const read = withEffectiveMark({
    ...stored,
    attendance_entry_corrections: [
      { status: "present", version_no: 2, organization_id: "school-2" },
    ],
  });

  assertEquals(read, stored);
});
