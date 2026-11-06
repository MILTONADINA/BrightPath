// Shared fixtures for the mpesa-webhook behavioural tests: a small stateful
// in-memory stand-in for the Supabase tables the handler touches, a recording
// settlement client, and a scripted Daraja fetcher. Test-only.
import type {
  CanonicalMobileMoneySettlementRequest,
  MobileMoneySettlementClient,
} from "../_shared/mobile-money-settlement.ts";

export type Row = Record<string, unknown>;
type TableName = "payments" | "subscription_payments" | "webhook_logs";
type Filter = readonly ["eq" | "neq" | "is", string, unknown];

export interface DbEvent {
  readonly kind: "select" | "update" | "insert";
  readonly table: string;
  readonly values?: Row;
}

/** One timeline shared by the DB, the verifier and the settlement client. */
export type Timeline = string[];

export function createFakeDb(
  seed: Partial<Record<TableName, Row[]>>,
  timeline: Timeline = [],
) {
  const tables: Record<TableName, Row[]> = {
    payments: (seed.payments ?? []).map((row) => ({ ...row })),
    subscription_payments: (seed.subscription_payments ?? []).map((row) => ({
      ...row,
    })),
    webhook_logs: (seed.webhook_logs ?? []).map((row) => ({ ...row })),
  };
  const events: DbEvent[] = [];

  function query(table: TableName) {
    let mode: "select" | "update" | "insert" = "select";
    let values: Row = {};
    let max = Infinity;
    const filters: Filter[] = [];

    const matches = (row: Row) =>
      filters.every(([op, column, value]) =>
        op === "eq"
          ? row[column] === value
          : op === "is"
          ? (row[column] ?? null) === value
          : row[column] !== value
      );

    function run(single: boolean) {
      if (mode === "insert") {
        tables[table].push({ ...values });
        events.push({ kind: "insert", table, values });
        timeline.push(`insert:${table}`);
        return { data: null, error: null };
      }
      const rows = tables[table].filter(matches).slice(0, max);
      if (mode === "update") {
        for (const row of rows) Object.assign(row, values);
        events.push({ kind: "update", table, values });
        timeline.push(`update:${table}`);
      } else {
        events.push({ kind: "select", table });
        timeline.push(`select:${table}`);
      }
      if (single) {
        return rows.length > 1
          ? { data: null, error: { message: "multiple rows" } }
          : { data: rows[0] ?? null, error: null };
      }
      return { data: rows, error: null };
    }

    const builder = {
      select(_columns?: string) {
        return builder;
      },
      update(next: Row) {
        mode = "update";
        values = next;
        return builder;
      },
      insert(next: Row) {
        mode = "insert";
        values = next;
        return builder;
      },
      eq(column: string, value: unknown) {
        filters.push(["eq", column, value]);
        return builder;
      },
      is(column: string, value: null) {
        filters.push(["is", column, value]);
        return builder;
      },
      neq(column: string, value: unknown) {
        filters.push(["neq", column, value]);
        return builder;
      },
      limit(count: number) {
        max = count;
        return builder;
      },
      maybeSingle() {
        return Promise.resolve(run(true));
      },
      then<T>(
        resolve: (value: ReturnType<typeof run>) => T,
        reject?: (reason: unknown) => T,
      ) {
        return Promise.resolve(run(false)).then(resolve, reject);
      },
    };
    return builder;
  }

  return {
    tables,
    events,
    timeline,
    client: {
      from(table: string) {
        if (!(table in tables)) throw new Error(`unexpected table ${table}`);
        return query(table as TableName);
      },
    },
    writes: () => events.filter((e) => e.kind !== "select"),
    writesTo: (table: string) =>
      events.filter((e) => e.kind !== "select" && e.table === table),
  };
}

export function createFakeSettlement(
  timeline: Timeline = [],
  outcome: "settled" | "quarantined" = "settled",
) {
  const requests: CanonicalMobileMoneySettlementRequest[] = [];
  const client: MobileMoneySettlementClient = {
    settleMobileMoney(request) {
      requests.push(request);
      timeline.push(`settle:${request.kind}`);
      return Promise.resolve({ data: outcome, error: null });
    },
  };
  return { client, requests };
}

export interface ScriptedDaraja {
  readonly fetcher: typeof fetch;
  readonly calls: { url: string; init: RequestInit | undefined }[];
}

/** Scripted Daraja: `query` answers the STK query, `token` the OAuth call. */
export function scriptedDaraja(
  query: () => Response,
  token: () => Response = () =>
    Response.json({ access_token: "tok", expires_in: "3599" }),
): ScriptedDaraja {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetcher = (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push({ url, init });
    return Promise.resolve(url.includes("/oauth/") ? token() : query());
  };
  return { fetcher, calls };
}

/**
 * Structural proof that the URL secret is compared in constant time. A pure
 * function cannot show timing from the outside, so the handler source is
 * checked: the default comparator is the shared timingSafeEqual and the secret
 * is never compared with an equality operator.
 */
export function secretComparisonProblems(source: string): string[] {
  const problems: string[] = [];
  if (
    !source.includes(
      'import { timingSafeEqual } from "../_shared/constant-time.ts"',
    )
  ) problems.push("constant-time helper is not imported");
  if (!source.includes("dependencies.secretEquals ?? timingSafeEqual")) {
    problems.push("default comparator is not timingSafeEqual");
  }
  if (
    /presentedSecret\s*[!=]==?/.test(source) ||
    /[!=]==?\s*(webhookSecret|presentedSecret)/.test(source)
  ) problems.push("secret compared with an equality operator");
  return problems;
}
