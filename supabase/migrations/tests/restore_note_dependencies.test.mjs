// Gate [73] restore notes (INV-TENANCY-030, feature 14 FR-007): the restore and forward-recovery
// notes in scripts/migration-review-declarations.json name every later migration that must be
// reverted first, remove objects in an order the database accepts, and state the rows and values
// a reversal puts at risk. Derived mechanically by scripts/check-restore-note-dependencies.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { analyse, updateRevertFirst } from "../../../scripts/check-restore-note-dependencies.mjs";
import { readMigrationDir } from "../../../scripts/check-migration-review.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const declarations = () => JSON.parse(readFileSync(join(root, "scripts/migration-review-declarations.json"), "utf8"));
const chain = readMigrationDir(join(root, "supabase/migrations"));
const problemsOf = (json, files = chain) => analyse(json, files).flatMap((r) => r.problems);

const NOTE = (lines) => ({ restore: { "20990101000001_a.sql": { lines } } });
const EARLY = { name: "20990101000000_base.sql", sql: "CREATE TABLE public.parent (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, state text CHECK (state IN ('a')));\n" };

test("every restore note in the repository passes the dependency check", () => {
  assert.deepEqual(problemsOf(declarations()), []);
});

test("removing one revert-first entry from a real note is caught (R1)", () => {
  const json = declarations();
  const file = "20261110124019_tertiary_exam_registration_decisions.sql";
  const dropped = "20261110124051_tertiary_exam_seat_reservations";
  json.restore[file].lines = json.restore[file].lines.map((l) => l.replace(`${dropped}, `, ""));
  const problems = problemsOf(json);
  assert.equal(problems.length, 1, problems.join("\n"));
  assert.match(problems[0], new RegExp(`^R1 ${file}: revert first ${dropped} \\(it depends on university_exam_registrations_id_tenant_key\\)`));
});

test("a foreign key onto a removed unique key is a dependency even when the key is never named", () => {
  const files = [
    EARLY,
    { name: "20990101000001_a.sql", sql: "ALTER TABLE public.parent ADD CONSTRAINT parent_id_tenant_key UNIQUE (id, tenant_id);\nCREATE TABLE public.a_rows (id uuid PRIMARY KEY);\n" },
    { name: "20990101000002_b.sql", sql: "CREATE TABLE public.b_rows (id uuid PRIMARY KEY, p uuid, t uuid, FOREIGN KEY (p, t) REFERENCES public.parent (id, tenant_id));\n" },
  ];
  const lines = ["Restore path: forward recovery. x.", "No later migration mentions these objects.", "Reversal is a new migration that runs these steps in this order. First it undoes: remove constraint parent_id_tenant_key. Then it removes the table a_rows.", "Rows written to this table since apply are lost by the removal, so export them first."];
  assert.deepEqual(problemsOf(NOTE(lines), files), [
    "R1 20990101000001_a.sql: revert first 20990101000002_b (it depends on parent_id_tenant_key)",
    "R1 20990101000001_a.sql: says no later migration depends on these objects, but 1 do",
  ]);
  const fixed = lines.map((l) => l.replace("No later migration mentions these objects.", "Revert first, newest first, the later migrations that depend on these objects (20990101000002_b)."));
  assert.deepEqual(problemsOf(NOTE(fixed), files), []);
});

test("a truncated revert-first list is refused (R2)", () => {
  const files = [EARLY, { name: "20990101000001_a.sql", sql: "CREATE TABLE public.a_rows (id uuid PRIMARY KEY);\n" }];
  const lines = ["Restore path: additive. x.", "Reversal is a new migration that removes the table a_rows.", "Revert first the later migrations that mention these objects (and 2 more).", "Rows written to this table since apply are lost by the removal, so export them first."];
  assert.deepEqual(problemsOf(NOTE(lines), files), ['R2 20990101000001_a.sql: the revert-first list is truncated ("and N more")']);
});

test("a table removed before the column, foreign key or trigger that depends on it is refused (R3)", () => {
  const files = [EARLY, {
    name: "20990101000001_a.sql",
    sql: [
      "CREATE TABLE public.a_rows (id uuid PRIMARY KEY);",
      "ALTER TABLE public.parent ADD COLUMN a_id uuid REFERENCES public.a_rows (id);",
      "CREATE FUNCTION public.a_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;",
      "CREATE TRIGGER parent_a_guard BEFORE UPDATE ON public.parent FOR EACH ROW EXECUTE FUNCTION public.a_guard();",
    ].join("\n"),
  }];
  const wrong = ["Restore path: forward recovery. x.", "No later migration mentions these objects.", "Reversal is a new migration that runs these steps in this order. It removes the table a_rows, then the function a_guard().", "It undoes: remove column parent.a_id (its values are lost), remove trigger parent_a_guard from parent.", "Removing a column destroys its values, so export the removed columns first.", "Rows written to this table since apply are lost by the removal, so export them first."];
  assert.deepEqual(problemsOf(NOTE(wrong), files), [
    "R3 20990101000001_a.sql: parent.a_id references a_rows but is removed after it",
    "R3 20990101000001_a.sql: trigger parent_a_guard on parent runs a_guard() but is removed after it",
  ]);
  const right = [wrong[0], wrong[1], "Reversal is a new migration that runs these steps in this order. First it undoes: remove trigger parent_a_guard from parent, remove column parent.a_id (its values are lost).", "Then it removes the table a_rows, then the function a_guard().", wrong[4], wrong[5]];
  assert.deepEqual(problemsOf(NOTE(right), files), []);
});

test("a narrower constraint put back without the rows that block it, and lost values without an export, are refused (R4, R5)", () => {
  const files = [EARLY, {
    name: "20990101000001_a.sql",
    sql: "ALTER TABLE public.parent DROP CONSTRAINT parent_state_check;\nALTER TABLE public.parent ADD CONSTRAINT parent_state_check CHECK (state IN ('a', 'b'));\nALTER TABLE public.parent ADD COLUMN note text;\n",
  }];
  const lines = ["Restore path: forward recovery. x.", "No later migration mentions these objects.", "Reversal is a new migration that runs these steps in this order. First it undoes: put back the earlier definition of constraint parent_state_check on parent, remove column parent.note (its values are lost)."];
  assert.deepEqual(problemsOf(NOTE(lines), files), [
    "R4 20990101000001_a.sql: puts back parent_state_check without naming the rows that would block it",
    "R5 20990101000001_a.sql: removes columns but never says to export their values first",
  ]);
  const fixed = [...lines, "Rows written since apply with state b make the restore of parent_state_check fail, so export and remove them first.", "Removing a column destroys its values, so export the removed columns first."];
  assert.deepEqual(problemsOf(NOTE(fixed), files), []);
});

test("the revert-first lists are regenerated from the chain, never by hand (--write)", () => {
  const files = [
    EARLY,
    { name: "20990101000001_a.sql", sql: "ALTER TABLE public.parent ADD CONSTRAINT parent_id_tenant_key UNIQUE (id, tenant_id);\nCREATE TABLE public.a_rows (id uuid PRIMARY KEY);\n" },
    { name: "20990101000002_b.sql", sql: "CREATE TABLE public.b_rows (id uuid PRIMARY KEY, p uuid, t uuid, FOREIGN KEY (p, t) REFERENCES public.parent (id, tenant_id));\n" },
    { name: "20990101000003_c.sql", sql: "CREATE INDEX a_rows_id_idx ON public.a_rows (id);\n" },
  ];
  const tail = ["Reversal is a new migration that runs these steps in this order. First it undoes: remove constraint parent_id_tenant_key. Then it removes the table a_rows.", "Rows written to this table since apply are lost by the removal, so export them first."];
  const none = NOTE(["Restore path: forward recovery. x.", "No later migration mentions these objects.", ...tail]);
  assert.deepEqual(updateRevertFirst(none, files), ["20990101000001_a.sql"]);
  assert.equal(none.restore["20990101000001_a.sql"].lines[1], "Revert first, newest first, the later migrations that depend on these objects (20990101000003_c, 20990101000002_b).");
  assert.deepEqual(problemsOf(none, files), []);
  const partial = NOTE(["Restore path: forward recovery. x.", "Revert first the later migrations that mention these objects (20990101000002_b).", ...tail]);
  assert.deepEqual(updateRevertFirst(partial, files), ["20990101000001_a.sql"]);
  assert.match(partial.restore["20990101000001_a.sql"].lines[1], /\(20990101000003_c, 20990101000002_b\)\.$/);
  assert.deepEqual(problemsOf(partial, files), []);
  assert.deepEqual(updateRevertFirst(partial, files), []);
});
