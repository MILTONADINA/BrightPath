import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

function body(name: string, next: string): string {
  const start = source.indexOf(`async function ${name}(`);
  const end = source.indexOf(`async function ${next}(`, start + 1);
  assert(start >= 0 && end > start, `${name} function boundaries must exist`);
  return source.slice(start, end);
}

Deno.test("all authoritative import writers proxy the canonical Nest contracts", () => {
  const student = body("importStudent", "importStaff");
  const staff = body("importStaff", "importParent");
  const parent = source.slice(source.indexOf("async function importParent("));

  assert(student.includes('"students/import-row"'));
  assert(staff.includes('"staff"'));
  assert(parent.includes('"guardians/import-link"'));
  for (const writer of [student, staff, parent]) {
    assert(writer.includes("invokeCanonicalProvisioning("));
    assert(
      !/\.from\(["'](?:students|staff|guardians|student_guardians)["']\)\s*\.insert/
        .test(writer),
    );
    assert(!writer.includes("auth.admin.createUser"));
  }
});

Deno.test("student proxy preserves organization and guardian evidence", () => {
  const student = body("importStudent", "importStaff");
  for (
    const field of [
      "organization_id: organizationId",
      "guardian_first_name",
      "guardian_last_name",
      "guardian_phone",
      "guardian_email",
      "guardian_relationship",
    ]
  ) {
    assert(student.includes(field), `student payload must include ${field}`);
  }
});

Deno.test("canonical API configuration is proved before the effect loop", () => {
  const config = source.indexOf('Deno.env.get("BACKEND_URL")');
  const reservation = source.indexOf("reserveIdempotency(");
  const loop = source.indexOf("for (let i = 0; i < data.length; i++)");
  assert(config >= 0 && config < reservation && reservation < loop);
  assert(source.includes('req.headers.get("Authorization")'));
  assertEquals(source.includes("Canonical provisioning unavailable"), true);
});

Deno.test("canonical reconciliation is not collapsed into an ordinary row failure", () => {
  const typedCatch = source.indexOf(
    "error instanceof CanonicalProvisioningReconciliationRequired",
  );
  const failureTally = source.indexOf("results.failed++;", typedCatch);
  assert(typedCatch >= 0 && failureTally > typedCatch);
  const catchBlock = source.slice(typedCatch, failureTally);
  assert(catchBlock.includes("results.reconciliation_required.push"));
  assert(catchBlock.includes("reconciliation_id: error.reconciliationId"));
  assert(catchBlock.includes("continue;"));
  assert(source.includes("status: responseStatus"));
  assert(source.includes("status_code: responseStatus"));
  assert(
    source.includes(
      "provisioning_status: results.reconciliation_required.length > 0",
    ),
  );
});

Deno.test("an open batch reservation returns its own reconciliation identity", () => {
  const inDoubt = source.indexOf('outcome.status === "in_doubt"');
  assert(inDoubt >= 0);
  const response = source.slice(inDoubt, inDoubt + 700);
  assert(response.includes('code: "IMPORT_OUTCOME_IN_DOUBT"'));
  assert(response.includes("reconciliation_id: candidate"));
});

Deno.test("row receipts bind the resolved batch effect, not the raw client key", () => {
  const loop = source.indexOf("for (let i = 0; i < data.length; i++)");
  const audit = source.indexOf("// Log import", loop);
  assert(loop >= 0 && audit > loop);
  const effects = source.slice(loop, audit);
  for (const type of ["students", "staff", "parents"]) {
    assert(
      effects.includes(`operationKey: \`${"${scopedKey}"}:${type}:${"${i}"}\``),
      `${type} must use the effect-bound reservation identity`,
    );
  }
  assert(
    !effects.includes("${idempotencyKey}"),
    "a raw file key does not bind mapping, organization, or normalized effect",
  );
});
