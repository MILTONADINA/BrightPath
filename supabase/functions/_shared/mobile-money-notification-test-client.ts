import type { DecimalMoneyString } from "./exact-money.ts";

export interface TestPaymentRow extends Record<string, unknown> {
  id: string;
  payment_reference: string;
  status: string;
  payment_method: string;
  amount: DecimalMoneyString;
  currency: string;
  student_id: string;
  guardian_id: string | null;
  processed_by: string | null;
  tenant_id: string;
  invoice_id: string;
  metadata: Record<string, unknown>;
}

type DatabaseError = { code: string; message: string };

type Filter =
  | { kind: "eq"; column: string; value: unknown }
  | { kind: "in"; column: string; values: unknown[] }
  | { kind: "not-null"; column: string };

function valueAt(row: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (value, part) =>
      value && typeof value === "object"
        ? (value as Record<string, unknown>)[part]
        : undefined,
    row,
  );
}

class TestQuery implements PromiseLike<{ data: unknown; error: unknown }> {
  private readonly filters: Filter[] = [];
  private rowLimit: number | undefined;

  constructor(
    private readonly client: MobileMoneyNotificationTestClient,
    private readonly table: string,
    private readonly operation: "select" | "insert" | "update",
    private readonly inserted?: Record<string, unknown>,
  ) {}

  select(_columns: string): this {
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ kind: "eq", column, value });
    return this;
  }

  in(column: string, values: unknown[]): this {
    this.filters.push({ kind: "in", column, values });
    return this;
  }

  not(column: string, operator: string, value: unknown): this {
    if (operator === "is" && value === null) {
      this.filters.push({ kind: "not-null", column });
    }
    return this;
  }

  order(_column: string, _options?: { ascending?: boolean }): this {
    return this;
  }

  limit(value: number): this {
    this.rowLimit = value;
    return this;
  }

  async maybeSingle(): Promise<{ data: unknown; error: unknown }> {
    const result = await this.execute();
    const rows = Array.isArray(result.data) ? result.data : [];
    return { data: rows[0] ?? null, error: result.error };
  }

  then<TResult1 = { data: unknown; error: unknown }, TResult2 = never>(
    onfulfilled?:
      | ((
        value: { data: unknown; error: unknown },
      ) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private matches(row: Record<string, unknown>): boolean {
    return this.filters.every((filter) => {
      const value = valueAt(row, filter.column);
      if (filter.kind === "eq") return value === filter.value;
      if (filter.kind === "in") return filter.values.includes(value);
      return value !== null && value !== undefined;
    });
  }

  private execute(): Promise<{ data: unknown; error: unknown }> {
    if (this.operation === "insert") {
      return Promise.resolve(
        this.client.insert(this.table, this.inserted ?? {}),
      );
    }

    const rows = this.client.rows(this.table).filter((row) =>
      this.matches(row)
    );
    if (this.operation === "update") {
      for (const row of rows) Object.assign(row, this.inserted ?? {});
    }
    return Promise.resolve({
      data: this.rowLimit === undefined ? rows : rows.slice(0, this.rowLimit),
      error: null,
    });
  }
}

/** Stateful Supabase double used by both provider handler tests. */
export class MobileMoneyNotificationTestClient {
  readonly notifications: Record<string, unknown>[] = [];
  readonly webhookLogs: Record<string, unknown>[] = [];
  readonly rpcCalls: Array<{ name: string; args: Record<string, unknown> }> =
    [];
  notificationInsertAttempts = 0;
  notificationInsertError: DatabaseError | null = null;
  feeSettlementResult: "settled" | "quarantined" | "unchanged" = "settled";
  subscriptionSettlementResult: "settled" | "quarantined" | "unchanged" =
    "settled";
  subscriptionPayment: Record<string, unknown> | null = null;
  correlationRows: Record<string, unknown>[];

  constructor(
    readonly payment: TestPaymentRow,
    readonly guardianUserId: string,
    readonly studentProfileId: string | null,
  ) {
    this.correlationRows = ["mtn", "airtel"].map((provider) => ({
      key: `provider-correlation:${provider}:${payment.payment_reference}`,
      tenant_id: payment.tenant_id,
      response: {
        __providerCorrelation: true,
        provider,
        tenantId: payment.tenant_id,
        paymentTable: "payments",
        paymentId: payment.id,
      },
    }));
  }

  from(table: string) {
    return {
      select: (columns: string) =>
        new TestQuery(this, table, "select").select(columns),
      insert: (row: Record<string, unknown>) =>
        new TestQuery(this, table, "insert", row),
      update: (row: Record<string, unknown>) =>
        new TestQuery(this, table, "update", row),
    };
  }

  settleMobileMoney(args: Record<string, unknown>) {
    this.rpcCalls.push({ name: String(args.kind), args });
    if (args.kind === "fee") {
      const amountMismatch = args.provider_amount !== this.payment.amount;
      const currencyMismatch = args.provider_currency !== this.payment.currency;
      const providerMismatch = amountMismatch || currencyMismatch;
      if (providerMismatch) {
        const originalInvoiceId = this.payment.invoice_id;
        this.payment.status = "completed";
        this.payment.invoice_id = null as unknown as string;
        this.payment.amount = String(args.provider_amount);
        this.payment.currency = String(args.provider_currency);
        this.payment.metadata = {
          ...this.payment.metadata,
          needs_review: true,
          review_reason: amountMismatch
            ? "provider_payment_amount_mismatch"
            : "provider_payment_currency_mismatch",
          original_invoice_id: originalInvoiceId,
        };
        return Promise.resolve({ data: "quarantined", error: null });
      }
      if (this.feeSettlementResult !== "unchanged") {
        this.payment.status = "completed";
      }
      const needsReview = this.payment.metadata.needs_review === true ||
        this.payment.invoice_id === null;
      return Promise.resolve({
        data: needsReview ? "quarantined" : this.feeSettlementResult,
        error: null,
      });
    }
    if (args.kind === "subscription" && this.subscriptionPayment) {
      if (this.subscriptionSettlementResult !== "unchanged") {
        this.subscriptionPayment.status = this.subscriptionSettlementResult ===
            "settled"
          ? "completed"
          : "refund_required";
      }
      return Promise.resolve({
        data: this.subscriptionSettlementResult,
        error: null,
      });
    }
    return Promise.resolve({
      data: null,
      error: { code: "INVALID_KIND", message: "unexpected settlement kind" },
    });
  }

  rows(table: string): Record<string, unknown>[] {
    if (table === "idempotency_keys") {
      return this.correlationRows;
    }
    if (table === "payments") return [this.payment];
    if (table === "subscription_payments") {
      return this.subscriptionPayment ? [this.subscriptionPayment] : [];
    }
    if (table === "students") {
      return [{
        id: this.payment.student_id,
        tenant_id: this.payment.tenant_id,
        profile_id: this.studentProfileId,
      }];
    }
    if (table === "guardians") {
      return [{
        id: this.payment.guardian_id,
        tenant_id: this.payment.tenant_id,
        user_id: this.guardianUserId,
      }];
    }
    if (table === "student_guardians") {
      return [{
        id: "55555555-5555-4555-8555-555555555555",
        tenant_id: this.payment.tenant_id,
        student_id: this.payment.student_id,
        guardian_id: this.payment.guardian_id,
        is_primary_contact: true,
        guardians: {
          user_id: this.guardianUserId,
          tenant_id: this.payment.tenant_id,
        },
      }];
    }
    if (table === "notifications") return this.notifications;
    if (table === "webhook_logs") return this.webhookLogs;
    throw new Error(`Unexpected table ${table}`);
  }

  insert(table: string, row: Record<string, unknown>) {
    if (table === "webhook_logs") {
      this.webhookLogs.push(structuredClone(row));
      return { data: [structuredClone(row)], error: null };
    }
    if (table !== "notifications") {
      throw new Error(`Unexpected insert into ${table}`);
    }
    this.notificationInsertAttempts += 1;
    if (this.notificationInsertError) {
      return { data: null, error: this.notificationInsertError };
    }
    if (this.notifications.some((stored) => stored.id === row.id)) {
      return {
        data: null,
        error: { code: "23505", message: "duplicate notification id" },
      };
    }
    this.notifications.push(structuredClone(row));
    return { data: [structuredClone(row)], error: null };
  }
}
