// Shared fixtures for the mpesa-webhook behavioural tests: a small stateful
// in-memory stand-in for the Supabase tables the handler touches, a recording
// settlement client, and a scripted Daraja fetcher. Test-only.
import type {
  CanonicalMobileMoneySettlementRequest,
  MobileMoneySettlementClient,
} from "../_shared/mobile-money-settlement.ts";

export type Row = Record<string, unknown>;
type TableName =
  | "payments"
  | "subscription_payments"
  | "webhook_logs"
  | "payment_gateway_settings";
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
  options: {
    /** Tables whose reads resolve with { error }, as supabase-js does. */
    readonly failReads?: readonly string[];
  } = {},
) {
  const tables: Record<TableName, Row[]> = {
    payments: (seed.payments ?? []).map((row) => ({ ...row })),
    subscription_payments: (seed.subscription_payments ?? []).map((row) => ({
      ...row,
    })),
    webhook_logs: (seed.webhook_logs ?? []).map((row) => ({ ...row })),
    payment_gateway_settings: (seed.payment_gateway_settings ?? []).map(
      (row) => ({ ...row }),
    ),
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
      if (mode === "select" && options.failReads?.includes(table)) {
        return { data: null, error: { message: "read down" } };
      }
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

/**
 * Encrypt tenant gateway settings exactly as backend EncryptionService does
 * (PBKDF2-derived AES-256-GCM, stored as base64(IV + tag + ciphertext)), so the
 * edge decryption under test reads a real envelope. Test-only.
 */
export async function encryptGatewaySettingsForTest(
  settings: Record<string, unknown>,
  encryptionKey: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(encryptionKey),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode("brightpath-aes256-salt"),
      iterations: 100_000,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const iv = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, tagLength: 128 },
      key,
      encoder.encode(JSON.stringify(settings)),
    ),
  );
  const ciphertext = sealed.slice(0, -16);
  const tag = sealed.slice(-16);
  const packed = new Uint8Array(iv.length + tag.length + ciphertext.length);
  packed.set(iv);
  packed.set(tag, iv.length);
  packed.set(ciphertext, iv.length + tag.length);
  return btoa(String.fromCharCode(...packed));
}
