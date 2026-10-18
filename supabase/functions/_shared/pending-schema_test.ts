import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  isMissingFunctionError,
  PendingSchemaUnavailableError,
  requireAppliedSchema,
} from "./pending-schema.ts";

const FEATURE = "tagged-feature";
const MIGRATION = "20990101000000_tagged.sql";

Deno.test("requireAppliedSchema returns only the enclosed dependency result", async () => {
  let calls = 0;
  const data = await requireAppliedSchema(FEATURE, MIGRATION, () => {
    calls += 1;
    return Promise.resolve({ data: { tagged: true }, error: null });
  });
  assertEquals(data, { tagged: true });
  assertEquals(calls, 1);
});

Deno.test("requireAppliedSchema maps every missing-function 42883 shape to one named error", async () => {
  const missing = [
    { code: "42883", message: "tagged" },
    {
      code: "PGRST000",
      details: "SQLSTATE 42883: function tagged_rpc(uuid) does not exist",
    },
    {
      code: "PGRST202",
      message:
        "Could not find the function public.tagged_rpc in the schema cache",
    },
  ];
  for (const error of missing) {
    assert(isMissingFunctionError(error));
    await assertRejects(
      () =>
        requireAppliedSchema(
          FEATURE,
          MIGRATION,
          () => Promise.resolve({ data: null, error }),
        ),
      PendingSchemaUnavailableError,
      FEATURE,
    );
  }

  await assertRejects(
    () =>
      requireAppliedSchema(FEATURE, MIGRATION, () => {
        throw new Error(
          "SQLSTATE 42883: function public.tagged_rpc(uuid) does not exist",
        );
      }),
    PendingSchemaUnavailableError,
    FEATURE,
  );
});

Deno.test("requireAppliedSchema rethrows every non-schema error by identity", async () => {
  const tagged = { code: "42501", message: "tagged permission denial" };
  let caught: unknown;
  try {
    await requireAppliedSchema(
      FEATURE,
      MIGRATION,
      () => Promise.resolve({ data: null, error: tagged }),
    );
  } catch (error) {
    caught = error;
  }
  assert(caught === tagged);

  const thrown = new Error("tagged transport failure");
  try {
    await requireAppliedSchema(FEATURE, MIGRATION, () => {
      throw thrown;
    });
  } catch (error) {
    caught = error;
  }
  assert(caught === thrown);
});

Deno.test("queued finance RPC literals are enclosed by the real imported boundary", async () => {
  const source = await Deno.readTextFile(
    new URL("./finance-relation-materialization.ts", import.meta.url),
  );
  assert(
    source.includes(
      'import { requireAppliedSchema } from "./pending-schema.ts";',
    ),
  );
  for (
    const rpc of [
      "materialize_finance_reminder_invoice",
      "materialize_finance_receipt_payment",
      "materialize_finance_reminder_invoice_page",
      "materialize_finance_report_page",
    ]
  ) {
    const literal = `client.rpc("${rpc}"`;
    const at = source.indexOf(literal);
    assert(at >= 0, `missing literal invocation for ${rpc}`);
    const boundary = source.lastIndexOf("requireAppliedSchema(", at);
    assert(boundary >= 0 && at - boundary < 220, `${rpc} is not enclosed`);
  }
  assert(!source.includes("function requireAppliedSchema"));
  assert(!source.includes("client.rpc(rpc"));
});
