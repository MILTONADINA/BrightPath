import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

/** The `student_enrollments` read, isolated from the rest of the handler. */
function enrollmentQuery(): string {
  const start = source.indexOf('.from("student_enrollments")');
  assert(start >= 0, "the report card must read student_enrollments");
  const end = source.indexOf(".maybeSingle();", start);
  assert(end > start, "the enrolment read must terminate in maybeSingle()");
  return source.slice(start, end);
}

Deno.test("INV-CONTRACT-006: the card prints the REQUESTED term's class, not today's", () => {
  // Canonical: report-cards.service.ts loads student_enrollments with
  // `where: { deleted_at: null, term_id: termId }`, newest first, take 1.
  // Without the term predicate a Grade-7 Term-1 card printed the promoted
  // student's current "Grade 8" section.
  const query = enrollmentQuery();
  assert(
    query.includes('.eq("term_id", termId)'),
    "the enrolment must be scoped to the requested term",
  );
  assert(query.includes('.eq("tenant_id", tenantId)'));
  assert(query.includes('.is("deleted_at", null)'));
  assert(
    query.includes('.order("created_at", { ascending: false })') &&
      query.includes(".limit(1)"),
    "ties resolve to the newest enrolment for that term, as take:1 does",
  );
});

Deno.test("the enrolment read does not re-filter on the CURRENT status", () => {
  // `status = 'enrolled'` is what pinned the query to the active enrolment.
  // The canonical loader does not filter status: a completed or withdrawn
  // enrolment is still the class the student sat in that term, and academic
  // history is retained by design.
  assertEquals(enrollmentQuery().includes('.eq("status", "enrolled")'), false);
});

Deno.test("INV-CONTRACT-031: the grades read excludes tombstoned assessments", () => {
  const start = source.indexOf('.from("grades")');
  assert(start >= 0, "the report card must read grades");
  const end = source.indexOf("Student term report-card grades", start);
  assert(end > start, "the grades read must be bounded");
  assert(
    source.slice(start, end).includes('.is("assessments.deleted_at", null)'),
    "the inner-joined assessments must be live rows",
  );
});
