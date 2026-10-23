// Test double for `https://esm.sh/@supabase/supabase-js`.
//
// `loadEdgeHandler` rewrites an entrypoint's supabase-js import to this module,
// so the REAL handler runs against an in-memory PostgREST instead of the
// network. The double records the shape of every call — table, verb, filters,
// modifiers — and answers through a responder the test supplies, so a test can
// assert what the handler actually asked the database for.
//
// It deliberately implements no query semantics of its own: the responder owns
// the answers. A double that computed results would be a second implementation
// of the subject's data model (INV-VERIFY-023).

export interface PostgrestFilter {
  op: string;
  column: string;
  value: unknown;
}

export interface PostgrestOp {
  table: string;
  verb: "select" | "insert" | "update" | "upsert" | "delete";
  /** Row(s) for insert/update/upsert. */
  payload?: unknown;
  /** Column list for select, or the select() applied after a write. */
  columns?: string;
  /** Second argument of select(), e.g. { count: "exact", head: true }. */
  selectOptions?: Record<string, unknown>;
  /** Argument of delete(), e.g. { count: "exact" }. */
  deleteOptions?: Record<string, unknown>;
  filters: PostgrestFilter[];
  single?: "single" | "maybeSingle";
}

export interface PostgrestResult {
  data?: unknown;
  error?: unknown;
  count?: number | null;
}

export type PostgrestResponder = (
  op: PostgrestOp,
) => PostgrestResult | Promise<PostgrestResult>;

export type FunctionsInvokeResponder = (
  name: string,
  options: unknown,
) => { data: unknown; error: unknown } | Promise<
  { data: unknown; error: unknown }
>;

class QueryBuilder implements PromiseLike<PostgrestResult> {
  constructor(
    private readonly op: PostgrestOp,
    private readonly respond: PostgrestResponder,
    private readonly record: (op: PostgrestOp) => void,
  ) {}

  select(columns?: string, options?: Record<string, unknown>): QueryBuilder {
    if (this.op.verb === "select") this.op.verb = "select";
    this.op.columns = columns;
    if (options) this.op.selectOptions = options;
    return this;
  }

  insert(payload: unknown): QueryBuilder {
    this.op.verb = "insert";
    this.op.payload = payload;
    return this;
  }

  upsert(payload: unknown): QueryBuilder {
    this.op.verb = "upsert";
    this.op.payload = payload;
    return this;
  }

  update(payload: unknown): QueryBuilder {
    this.op.verb = "update";
    this.op.payload = payload;
    return this;
  }

  delete(options?: Record<string, unknown>): QueryBuilder {
    this.op.verb = "delete";
    if (options) this.op.deleteOptions = options;
    return this;
  }

  private filter(op: string, column: string, value: unknown): QueryBuilder {
    this.op.filters.push({ op, column, value });
    return this;
  }

  eq(column: string, value: unknown) {
    return this.filter("eq", column, value);
  }
  neq(column: string, value: unknown) {
    return this.filter("neq", column, value);
  }
  gt(column: string, value: unknown) {
    return this.filter("gt", column, value);
  }
  gte(column: string, value: unknown) {
    return this.filter("gte", column, value);
  }
  lt(column: string, value: unknown) {
    return this.filter("lt", column, value);
  }
  lte(column: string, value: unknown) {
    return this.filter("lte", column, value);
  }
  like(column: string, value: unknown) {
    return this.filter("like", column, value);
  }
  is(column: string, value: unknown) {
    return this.filter("is", column, value);
  }
  in(column: string, value: unknown) {
    return this.filter("in", column, value);
  }
  order(column: string, value?: unknown) {
    return this.filter("order", column, value ?? null);
  }
  limit(value: number) {
    return this.filter("limit", "", value);
  }

  single(): QueryBuilder {
    this.op.single = "single";
    return this;
  }

  maybeSingle(): QueryBuilder {
    this.op.single = "maybeSingle";
    return this;
  }

  then<TResult1 = PostgrestResult, TResult2 = never>(
    onfulfilled?:
      | ((value: PostgrestResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    this.record(this.op);
    return Promise.resolve(this.respond(this.op))
      .then((result) => ({
        data: result.data ?? null,
        error: result.error ?? null,
        count: result.count ?? null,
      }))
      .then(onfulfilled, onrejected);
  }
}

export interface FakeSupabaseClientOptions {
  /** Answers every table query. */
  respond: PostgrestResponder;
  /** Answers `.rpc(name, args)`. */
  rpc?: (
    name: string,
    args: unknown,
  ) => PostgrestResult | Promise<PostgrestResult>;
  /** Answers `.functions.invoke(name, options)`. */
  invoke?: FunctionsInvokeResponder;
  /** Answers `auth.getUser()`. */
  getUser?: () => Promise<{ data: { user: unknown }; error: unknown }>;
}

export interface FakeSupabaseClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
  rpc(name: string, args?: unknown): Promise<PostgrestResult>;
  functions: {
    invoke: FunctionsInvokeResponder;
  };
  auth: {
    getUser: () => Promise<{ data: { user: unknown }; error: unknown }>;
  };
  /** Every query the handler issued, in order. */
  readonly calls: PostgrestOp[];
  /** Every rpc the handler issued, in order. */
  readonly rpcCalls: Array<{ name: string; args: unknown }>;
}

export function createFakeSupabaseClient(
  options: FakeSupabaseClientOptions,
): FakeSupabaseClient {
  const calls: PostgrestOp[] = [];
  const rpcCalls: Array<{ name: string; args: unknown }> = [];
  return {
    calls,
    rpcCalls,
    from(table: string) {
      return new QueryBuilder(
        { table, verb: "select", filters: [] },
        options.respond,
        (op) => calls.push(op),
      );
    },
    async rpc(name: string, args?: unknown) {
      rpcCalls.push({ name, args });
      if (!options.rpc) {
        throw new Error(`unexpected rpc(${name}) — the test declared none`);
      }
      const result = await options.rpc(name, args);
      return {
        data: result.data ?? null,
        error: result.error ?? null,
        count: result.count ?? null,
      };
    },
    functions: {
      invoke: (name, invokeOptions) => {
        if (!options.invoke) {
          throw new Error(
            `unexpected functions.invoke(${name}) — the test declared none`,
          );
        }
        return options.invoke(name, invokeOptions);
      },
    },
    auth: {
      getUser: () =>
        options.getUser
          ? options.getUser()
          : Promise.resolve({ data: { user: null }, error: null }),
    },
  };
}

let active: ((url: string, key: string, options?: unknown) => unknown) | null =
  null;

/** Bind what the entrypoint's `createClient(...)` returns for this test. */
export function setCreateClientStub(
  factory: (url: string, key: string, options?: unknown) => unknown,
): void {
  active = factory;
}

export function clearCreateClientStub(): void {
  active = null;
}

/** Stand-in for supabase-js `createClient`. */
export function createClient(
  url: string,
  key: string,
  options?: unknown,
): unknown {
  if (!active) {
    throw new Error(
      "createClient was called before the test installed a stub — call " +
        "setCreateClientStub() first",
    );
  }
  return active(url, key, options);
}
