import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  appendMpesaReservationHint,
  MPESA_HANDOFF_ALIAS_PROVIDER,
  type MpesaHandoffAliasInsert,
  MpesaReferenceHandoffError,
  type MpesaReservationIdentity,
  persistMpesaReferenceHandoff,
  readMpesaReservationHint,
  repairMpesaReferenceForCallback,
} from "./mpesa-reference-handoff.ts";

const IDENTITY: MpesaReservationIdentity = {
  reservationId: "reservation-row-a",
  tenantId: "tenant-a",
  invoiceId: "invoice-a",
  localReference: "mpesa-reservation:local-a",
};
const CHECKOUT = "checkout-provider-a";

function mappedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: IDENTITY.reservationId,
    tenant_id: IDENTITY.tenantId,
    invoice_id: IDENTITY.invoiceId,
    payment_reference: CHECKOUT,
    status: "pending",
    ...overrides,
  };
}

function localRow(overrides: Record<string, unknown> = {}) {
  return mappedRow({
    payment_reference: IDENTITY.localReference,
    ...overrides,
  });
}

function aliasRow(
  overrides: Record<string, unknown> = {},
) {
  return {
    id: "alias-row-a",
    provider: MPESA_HANDOFF_ALIAS_PROVIDER,
    event_id: CHECKOUT,
    payload: {
      reservation_id: IDENTITY.reservationId,
      tenant_id: IDENTITY.tenantId,
      invoice_id: IDENTITY.invoiceId,
      local_reference: IDENTITY.localReference,
      checkout_request_id: CHECKOUT,
    },
    ...overrides,
  };
}

function callbackOptions(
  overrides: Record<string, unknown> = {},
) {
  return {
    checkoutRequestId: CHECKOUT,
    reservationHint: IDENTITY,
    readAlias: () => Promise.resolve({ data: [], error: null }),
    readMappedReservation: () =>
      Promise.resolve({ data: [mappedRow()], error: null }),
    readFeePaymentWithReference: () =>
      Promise.resolve({ data: [], error: null }),
    readLocalReservation: () =>
      Promise.resolve({ data: [localRow()], error: null }),
    updateLocalReservation: () =>
      Promise.resolve({
        data: [{ id: IDENTITY.reservationId }],
        error: null,
      }),
    ...overrides,
  };
}

Deno.test("an exact main-row M-Pesa handoff stores no redundant alias", async () => {
  let mappedReads = 0;
  let aliasWrites = 0;
  const result = await persistMpesaReferenceHandoff({
    identity: IDENTITY,
    checkoutRequestId: CHECKOUT,
    updateReservation: () =>
      Promise.resolve({
        data: [{ id: IDENTITY.reservationId }],
        error: null,
      }),
    readMappedReservation: () => {
      mappedReads += 1;
      return Promise.resolve({ data: [], error: null });
    },
    insertAlias: () => {
      aliasWrites += 1;
      return Promise.resolve({ data: null, error: null });
    },
    readAlias: () => Promise.resolve({ data: [], error: null }),
  });

  assertEquals(result, "mapped");
  assertEquals(mappedReads, 0);
  assertEquals(aliasWrites, 0);
});

Deno.test("a committed handoff with a lost update response is recovered without an alias", async () => {
  let aliasWrites = 0;
  const result = await persistMpesaReferenceHandoff({
    identity: IDENTITY,
    checkoutRequestId: CHECKOUT,
    updateReservation: () =>
      Promise.resolve({
        data: null,
        error: { message: "handoff response lost" },
      }),
    readMappedReservation: () =>
      Promise.resolve({ data: [mappedRow()], error: null }),
    insertAlias: () => {
      aliasWrites += 1;
      return Promise.resolve({ data: null, error: null });
    },
    readAlias: () => Promise.resolve({ data: [], error: null }),
  });

  assertEquals(result, "mapped");
  assertEquals(aliasWrites, 0);
});

Deno.test("a failed main-row handoff preserves an exact durable alias", async () => {
  const aliases: MpesaHandoffAliasInsert[] = [];
  let updateAttempts = 0;
  let mappedReads = 0;
  const result = await persistMpesaReferenceHandoff({
    identity: IDENTITY,
    checkoutRequestId: CHECKOUT,
    updateReservation: () => {
      updateAttempts += 1;
      return Promise.resolve({
        data: [],
        error: { message: "main row unavailable" },
      });
    },
    readMappedReservation: () => {
      mappedReads += 1;
      return Promise.resolve({ data: [], error: null });
    },
    insertAlias: (row) => {
      aliases.push(row);
      return Promise.resolve({ data: aliasRow(), error: null });
    },
    readAlias: () => Promise.resolve({ data: [], error: null }),
  });

  assertEquals(result, "aliased");
  assertEquals(updateAttempts, 2);
  assertEquals(mappedReads, 2);
  assertEquals(aliases.length, 1);
  assertEquals(aliases[0], {
    tenant_id: "tenant-a",
    provider: MPESA_HANDOFF_ALIAS_PROVIDER,
    event_type: "subscription_reference_handoff",
    event_id: CHECKOUT,
    payload: {
      reservation_id: "reservation-row-a",
      tenant_id: "tenant-a",
      invoice_id: "invoice-a",
      local_reference: "mpesa-reservation:local-a",
      checkout_request_id: CHECKOUT,
    },
    status: "pending",
  });
});

Deno.test("a committed alias with a lost insert response is recovered exactly", async () => {
  const aliases = [aliasRow()];
  const result = await persistMpesaReferenceHandoff({
    identity: IDENTITY,
    checkoutRequestId: CHECKOUT,
    updateReservation: () =>
      Promise.resolve({ data: [], error: { message: "write failed" } }),
    readMappedReservation: () => Promise.resolve({ data: [], error: null }),
    insertAlias: () =>
      Promise.resolve({
        data: null,
        error: { message: "alias response lost" },
      }),
    readAlias: () => Promise.resolve({ data: aliases, error: null }),
  });

  assertEquals(result, "aliased");
  assertEquals(aliases.length, 1);
  assertEquals(aliases[0].event_id, CHECKOUT);
  assertEquals(
    (aliases[0].payload as Record<string, unknown>).local_reference,
    IDENTITY.localReference,
  );
});

Deno.test("handoff recovery never accepts another reservation's mapped or alias row", async () => {
  const wrongMapped = mappedRow({ id: "reservation-row-other" });
  const wrongAlias = aliasRow({
    payload: {
      ...(aliasRow().payload as Record<string, unknown>),
      local_reference: "mpesa-reservation:other",
    },
  });
  let aliasWrites = 0;

  await assertRejects(
    () =>
      persistMpesaReferenceHandoff({
        identity: IDENTITY,
        checkoutRequestId: CHECKOUT,
        updateReservation: () =>
          Promise.resolve({ data: [], error: { message: "write failed" } }),
        readMappedReservation: () =>
          Promise.resolve({ data: [wrongMapped], error: null }),
        insertAlias: () => {
          aliasWrites += 1;
          return Promise.resolve({
            data: null,
            error: { message: "conflict" },
          });
        },
        readAlias: () => Promise.resolve({ data: [wrongAlias], error: null }),
      }),
    MpesaReferenceHandoffError,
    "conflict",
  );
  assertEquals(aliasWrites, 1);
  assertEquals(wrongMapped.id, "reservation-row-other");
  assertEquals(
    (wrongAlias.payload as Record<string, unknown>).local_reference,
    "mpesa-reservation:other",
  );
});

Deno.test("an unrelated M-Pesa callback performs no subscription repair", async () => {
  let mappedReads = 0;
  let localReads = 0;
  let writes = 0;
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      reservationHint: null,
      readMappedReservation: () => {
        mappedReads += 1;
        return Promise.resolve({ data: [], error: null });
      },
      readLocalReservation: () => {
        localReads += 1;
        return Promise.resolve({ data: [], error: null });
      },
      updateLocalReservation: () => {
        writes += 1;
        return Promise.resolve({ data: [], error: null });
      },
    }),
  );

  assertEquals(result, "not-applicable");
  assertEquals(mappedReads, 0);
  assertEquals(localReads, 0);
  assertEquals(writes, 0);
});

Deno.test("a provider-carried hint confirmed by its durable alias repairs the exact local row before settlement", async () => {
  const operations: string[] = [];
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
      readMappedReservation: () => {
        operations.push("read:mapped");
        return Promise.resolve({ data: [], error: null });
      },
      readLocalReservation: (identity: MpesaReservationIdentity) => {
        operations.push(`read:local:${identity.localReference}`);
        return Promise.resolve({ data: [localRow()], error: null });
      },
      updateLocalReservation: (identity: MpesaReservationIdentity) => {
        operations.push(`write:${identity.reservationId}:${CHECKOUT}`);
        return Promise.resolve({
          data: [{ id: identity.reservationId }],
          error: null,
        });
      },
    }),
  );

  assertEquals(result, "repaired");
  assertEquals(operations.length, 3);
  assertEquals(operations, [
    "read:mapped",
    "read:local:mpesa-reservation:local-a",
    "write:reservation-row-a:checkout-provider-a",
  ]);
});

Deno.test("a durable alias repairs the row when the callback URL has no hint", async () => {
  let writes = 0;
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      reservationHint: null,
      readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
      readMappedReservation: () => Promise.resolve({ data: [], error: null }),
      updateLocalReservation: () => {
        writes += 1;
        return Promise.resolve({
          data: [{ id: IDENTITY.reservationId }],
          error: null,
        });
      },
    }),
  );

  assertEquals(result, "repaired");
  assertEquals(writes, 1);
});

Deno.test("a URL hint with no durable alias and no mapped row never authorizes a repair write", async () => {
  let localReads = 0;
  let writes = 0;
  await assertRejects(
    () =>
      repairMpesaReferenceForCallback(
        callbackOptions({
          readAlias: () => Promise.resolve({ data: [], error: null }),
          readMappedReservation: () =>
            Promise.resolve({ data: [], error: null }),
          readLocalReservation: () => {
            localReads += 1;
            return Promise.resolve({ data: [localRow()], error: null });
          },
          updateLocalReservation: () => {
            writes += 1;
            return Promise.resolve({
              data: [{ id: IDENTITY.reservationId }],
              error: null,
            });
          },
        }),
      ),
    MpesaReferenceHandoffError,
    "no durable alias",
  );
  assertEquals(localReads, 0);
  assertEquals(writes, 0);
});

Deno.test("a URL hint is accepted without an alias only when the stored mapped row matches it exactly", async () => {
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      readAlias: () => Promise.resolve({ data: [], error: null }),
    }),
  );
  assertEquals(result, "already-mapped");
});

Deno.test("a callback leaves an already mapped exact reservation unchanged", async () => {
  let localReads = 0;
  let writes = 0;
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      readLocalReservation: () => {
        localReads += 1;
        return Promise.resolve({ data: [], error: null });
      },
      updateLocalReservation: () => {
        writes += 1;
        return Promise.resolve({ data: [], error: null });
      },
    }),
  );

  assertEquals(result, "already-mapped");
  assertEquals(localReads, 0);
  assertEquals(writes, 0);
});

Deno.test("a lost callback-repair response is recovered from the exact mapped row", async () => {
  let mappedReads = 0;
  const result = await repairMpesaReferenceForCallback(
    callbackOptions({
      readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
      readMappedReservation: () => {
        mappedReads += 1;
        return Promise.resolve({
          data: mappedReads === 1 ? [] : [mappedRow()],
          error: null,
        });
      },
      updateLocalReservation: () =>
        Promise.resolve({
          data: null,
          error: { message: "repair response lost" },
        }),
    }),
  );

  assertEquals(result, "repaired");
  assertEquals(mappedReads, 2);
});

Deno.test("callback repair rejects conflicting identities and non-exact local rows", async () => {
  const conflictingHint = {
    ...IDENTITY,
    reservationId: "reservation-row-other",
  };
  await assertRejects(
    () =>
      repairMpesaReferenceForCallback(
        callbackOptions({
          reservationHint: conflictingHint,
          readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
        }),
      ),
    MpesaReferenceHandoffError,
    "conflicts",
  );

  let writes = 0;
  await assertRejects(
    () =>
      repairMpesaReferenceForCallback(
        callbackOptions({
          readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
          readMappedReservation: () =>
            Promise.resolve({ data: [], error: null }),
          readLocalReservation: () =>
            Promise.resolve({
              data: [localRow(), localRow({ id: "reservation-row-copy" })],
              error: null,
            }),
          updateLocalReservation: () => {
            writes += 1;
            return Promise.resolve({ data: [], error: null });
          },
        }),
      ),
    MpesaReferenceHandoffError,
    "exact local reservation",
  );
  assertEquals(writes, 0);
});

Deno.test("M-Pesa callback hints preserve the secret and exact reservation tuple", () => {
  const base =
    "https://project.supabase.co/functions/v1/mpesa-webhook?s=secret";
  const hinted = appendMpesaReservationHint(base, IDENTITY);
  const parsed = new URL(hinted);

  assertEquals(parsed.searchParams.get("s"), "secret");
  assertEquals(readMpesaReservationHint(parsed), IDENTITY);
  assertEquals(readMpesaReservationHint(new URL(base)), null);
});

Deno.test("partial M-Pesa callback hints fail closed", async () => {
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        readMpesaReservationHint(
          new URL(
            "https://project.supabase.co/functions/v1/mpesa-webhook?s=secret&reservation=mpesa-reservation:local-a",
          ),
        )
      ),
    MpesaReferenceHandoffError,
    "incomplete",
  );
});

Deno.test("M-Pesa initiator and webhook wire exact alias and reservation filters", async () => {
  const initiator = await Deno.readTextFile(
    new URL("../initiate-mpesa-payment/index.ts", import.meta.url),
  );
  const webhook = await Deno.readTextFile(
    new URL("../mpesa-webhook/index.ts", import.meta.url),
  );

  assertEquals(initiator.includes("persistMpesaReferenceHandoff({"), true);
  assertEquals(initiator.includes("appendMpesaReservationHint("), true);
  assertEquals(initiator.includes('.from("webhook_logs")'), true);
  assertEquals(
    initiator.includes('.eq("provider", MPESA_HANDOFF_ALIAS_PROVIDER)'),
    true,
  );
  assertEquals(initiator.includes('.eq("invoice_id", invoice_id)'), true);
  assertEquals(webhook.includes("repairMpesaReferenceForCallback({"), true);
  assertEquals(
    webhook.includes("reservationHint: readMpesaReservationHint(url)"),
    true,
  );
  assertEquals(
    webhook.indexOf("repairMpesaReferenceForCallback({") <
      webhook.indexOf("// --- Idempotency check"),
    true,
  );
  const repairAt = webhook.indexOf("repairMpesaReferenceForCallback({");
  const idempotencyAt = webhook.indexOf("// --- Idempotency check", repairAt);
  const repairBlock = webhook.slice(repairAt, idempotencyAt);
  assertEquals(
    /\.eq\(["']id["'],\s*identity\.reservationId\)/.test(repairBlock),
    true,
  );
  assertEquals(
    /\.eq\(["']tenant_id["'],\s*identity\.tenantId\)/.test(repairBlock),
    true,
  );
  assertEquals(
    /\.eq\(["']invoice_id["'],\s*identity\.invoiceId\)/.test(repairBlock),
    true,
  );
  assertEquals(
    /\.eq\(["']payment_method["'],\s*["']mpesa["']\)/.test(repairBlock),
    true,
  );
  assertEquals(
    /\.eq\(["']status["'],\s*["']pending["']\)/.test(repairBlock),
    true,
  );
});

Deno.test("round 5: an alias with an empty identity field never identifies a reservation", async () => {
  for (
    const field of [
      "tenant_id",
      "reservation_id",
      "invoice_id",
      "local_reference",
    ]
  ) {
    let writes = 0;
    await assertRejects(
      () =>
        repairMpesaReferenceForCallback(
          callbackOptions({
            reservationHint: null,
            readAlias: () =>
              Promise.resolve({
                data: [aliasRow({
                  payload: { ...aliasRow().payload, [field]: "" },
                })],
                error: null,
              }),
            readMappedReservation: () =>
              Promise.resolve({ data: [], error: null }),
            updateLocalReservation: () => {
              writes += 1;
              return Promise.resolve({
                data: [{ id: IDENTITY.reservationId }],
                error: null,
              });
            },
          }),
        ),
      MpesaReferenceHandoffError,
      "did not identify one exact reservation",
    );
    assertEquals(writes, 0, `empty ${field}: no repair write`);
  }
});

Deno.test("round 5: a rejected local reservation (amount gate) is never written", async () => {
  let writes = 0;
  const options = (accept: boolean) =>
    callbackOptions({
      readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
      readMappedReservation: () => Promise.resolve({ data: [], error: null }),
      acceptLocalReservation: () => accept,
      updateLocalReservation: () => {
        writes += 1;
        return Promise.resolve({
          data: [{ id: IDENTITY.reservationId }],
          error: null,
        });
      },
    });
  assertEquals(
    await repairMpesaReferenceForCallback(options(false)),
    "rejected",
  );
  assertEquals(writes, 0);
  assertEquals(
    await repairMpesaReferenceForCallback(options(true)),
    "repaired",
  );
  assertEquals(writes, 1);
});

Deno.test("round 18: the mapped-reservation read receives the alias identity (tenant scope)", async () => {
  const seen: string[] = [];
  await repairMpesaReferenceForCallback(callbackOptions({
    readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
    readMappedReservation: (identity: { tenantId: string }) => {
      seen.push(identity.tenantId);
      return Promise.resolve({ data: [mappedRow()], error: null });
    },
  }));
  assertEquals(seen, [IDENTITY.tenantId]);
});

Deno.test("round 18: a reference already held by a fee payment is never written by the repair", async () => {
  let writes = 0;
  const result = await repairMpesaReferenceForCallback(callbackOptions({
    readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
    readMappedReservation: () => Promise.resolve({ data: [], error: null }),
    readFeePaymentWithReference: () =>
      Promise.resolve({ data: [{ id: "fee-payment-1" }], error: null }),
    updateLocalReservation: () => {
      writes += 1;
      return Promise.resolve({
        data: [{ id: IDENTITY.reservationId }],
        error: null,
      });
    },
  }));
  assertEquals(result, "reference-conflict");
  assertEquals(writes, 0);
});

Deno.test("round 18: a failed fee-payment reference read is retryable and writes nothing", async () => {
  let writes = 0;
  await assertRejects(
    () =>
      repairMpesaReferenceForCallback(callbackOptions({
        readAlias: () => Promise.resolve({ data: [aliasRow()], error: null }),
        readMappedReservation: () => Promise.resolve({ data: [], error: null }),
        readFeePaymentWithReference: () =>
          Promise.resolve({ data: null, error: { message: "db down" } }),
        updateLocalReservation: () => {
          writes += 1;
          return Promise.resolve({ data: [], error: null });
        },
      })),
    MpesaReferenceHandoffError,
    "db down",
  );
  assertEquals(writes, 0);
});
