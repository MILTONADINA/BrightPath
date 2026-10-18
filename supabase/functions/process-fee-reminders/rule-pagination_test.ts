import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  fetchAllActiveReminderRules,
  REMINDER_RULE_PAGE_SIZE,
} from "./rule-pagination.ts";

Deno.test("active reminder rules are read past a full PostgREST page", async () => {
  const ranges: Array<[number, number]> = [];
  const first = Array.from(
    { length: REMINDER_RULE_PAGE_SIZE },
    (_, index) => ({ id: `rule-${index}` }),
  );

  const rows = await fetchAllActiveReminderRules((from, to) => {
    ranges.push([from, to]);
    return {
      data: from === 0 ? first : [{ id: "rule-after-cap" }],
      error: null,
    };
  });

  assertEquals(rows.at(-1), { id: "rule-after-cap" });
  assertEquals(ranges, [
    [0, REMINDER_RULE_PAGE_SIZE - 1],
    [REMINDER_RULE_PAGE_SIZE, REMINDER_RULE_PAGE_SIZE * 2 - 1],
  ]);
});
