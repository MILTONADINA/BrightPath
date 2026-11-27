/** Strict boundary for INV-CONTRACT-024 service-role materializations. */
import { requireAppliedSchema } from "./pending-schema.ts";

export interface FinanceMaterializationClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{
    data: unknown;
    error: unknown;
  }>;
}

export type ReminderInvoiceMaterialization = {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  student_id: string;
  total_amount: string;
  amount_paid: string;
  status: string;
  currency: string;
  due_date: string;
  student: {
    organization_id: string;
    first_name: string;
    last_name: string;
    profile: ContactProfile;
  };
};

export type ReceiptPaymentMaterialization = {
  id: string;
  tenant_id: string;
  amount: string;
  currency: string;
  payment_method: string;
  payment_reference: string | null;
  payment_date: string;
  receipt_number: string;
  student_id: string;
  status: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
    profile_id: string | null;
    organization_id: string;
  };
};

export type ReminderCandidateMaterialization = {
  id: string;
  tenant_id: string;
  total_amount: string;
  amount_paid: string;
  currency: string;
  due_date: string;
  student_id: string;
  student: {
    first_name: string;
    last_name: string;
    guardian_phone: string | null;
    guardian_email: string | null;
    profile: ContactProfile;
  };
};

export type FeeReportMaterialization = {
  id: string;
  tenant_id: string;
  amount: string;
  currency: string;
  metadata: Record<string, unknown> | null;
  status: "completed";
  deleted_at: null;
  payment_date: string;
  created_at: string;
  student: {
    first_name: string;
    last_name: string;
    tenant_id: string;
    organization_id: string;
  };
};

export type InvoiceReportMaterialization = {
  id: string;
  tenant_id: string;
  student_id: string;
  issue_date: string;
  status: "pending" | "partial" | "overdue" | "paid";
  deleted_at: null;
  total_amount: string;
  amount_paid: string;
  currency: string;
  student: { id: string; organization_id: string };
};

type ContactProfile = { email: string | null; phone: string | null } | null;
type ObjectRow = Record<string, unknown> & { id: string };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)$/;
const GENERATION = /^[0-9]+$/;
const FILTER_IDENTITY = /^[0-9a-f]{32}$/;

function object(value: unknown, at: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${at} must be an object`);
  }
  return value as Record<string, unknown>;
}

function keys(
  value: Record<string, unknown>,
  expected: readonly string[],
  at: string,
): void {
  const actual = Object.keys(value).sort();
  const required = [...expected].sort();
  if (
    actual.length !== required.length ||
    actual.some((key, index) => key !== required[index])
  ) throw new Error(`${at} has an invalid field contract`);
}

function text(value: unknown, at: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${at} must be a non-empty string`);
  }
  return value;
}

function nullableText(value: unknown, at: string): string | null {
  return value === null ? null : text(value, at);
}

function id(value: unknown, at: string): string {
  const result = text(value, at);
  if (!UUID.test(result)) throw new Error(`${at} must be a UUID`);
  return result;
}

function nullableId(value: unknown, at: string): string | null {
  return value === null ? null : id(value, at);
}

function exactMoney(value: unknown, at: string): string {
  const result = text(value, at);
  if (!MONEY.test(result)) throw new Error(`${at} must be exact money text`);
  return result;
}

function moneyCents(value: unknown, at: string): {
  text: string;
  cents: bigint;
} {
  const result = exactMoney(value, at);
  return { text: result, cents: BigInt(result.replace(".", "")) };
}

function invoiceMoney(
  totalValue: unknown,
  paidValue: unknown,
  status: string | null,
  at: string,
): { total: string; paid: string } {
  const total = moneyCents(totalValue, `${at} total`);
  const paid = moneyCents(paidValue, `${at} paid`);
  if (total.cents < 0n || paid.cents > total.cents) {
    throw new Error(`${at} money equation mismatch`);
  }
  if (total.cents === 0n) {
    if (
      paid.cents !== 0n || status === null ||
      !new Set([
        "draft",
        "pending",
        "overdue",
        "paid",
        "cancelled",
        "refunded",
      ]).has(status)
    ) throw new Error(`${at} zero-money lifecycle mismatch`);
    return { total: total.text, paid: paid.text };
  }
  if (
    (status === "paid" && paid.cents !== total.cents) ||
    (status === "partial" &&
      (paid.cents <= 0n || paid.cents >= total.cents)) ||
    ((status === "pending" || status === "overdue") && paid.cents !== 0n)
  ) throw new Error(`${at} lifecycle money mismatch`);
  return { total: total.text, paid: paid.text };
}

function isoCurrency(value: unknown, at: string): string {
  const result = text(value, at);
  if (!/^[A-Z]{3}$/.test(result)) throw new Error(`${at} must be ISO-4217`);
  return result;
}

function calendarDay(value: unknown, at: string): string {
  const result = text(value, at);
  if (!DAY.test(result) || result.startsWith("0000-")) {
    throw new Error(`${at} must be YYYY-MM-DD`);
  }
  const parsed = new Date(`${result}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.valueOf()) ||
    parsed.toISOString().slice(0, 10) !== result
  ) throw new Error(`${at} must be a real calendar day`);
  return result;
}

function timestamp(value: unknown, at: string): string {
  const result = text(value, at);
  const match = TIMESTAMP.exec(result);
  if (!match || Number.isNaN(Date.parse(result))) {
    throw new Error(`${at} must be an RFC-3339 timestamp`);
  }
  calendarDay(match[1], `${at} date`);
  return result;
}

function profile(value: unknown, at: string): ContactProfile {
  if (value === null) return null;
  const row = object(value, at);
  keys(row, ["email", "phone"], at);
  return {
    email: nullableText(row.email, `${at}.email`),
    phone: nullableText(row.phone, `${at}.phone`),
  };
}

function reminderInvoice(
  value: unknown,
  tenantId: string,
): ReminderInvoiceMaterialization {
  const row = object(value, "reminder invoice");
  keys(row, [
    "id",
    "tenant_id",
    "organization_id",
    "student_id",
    "total_amount",
    "amount_paid",
    "status",
    "currency",
    "due_date",
    "student",
  ], "reminder invoice");
  if (id(row.tenant_id, "reminder tenant") !== tenantId) {
    throw new Error("reminder invoice tenant mismatch");
  }
  const student = object(row.student, "reminder student");
  keys(student, [
    "organization_id",
    "first_name",
    "last_name",
    "profile",
  ], "reminder student");
  const status = text(row.status, "reminder status");
  if (!new Set(["pending", "partial", "overdue"]).has(status)) {
    throw new Error("reminder invoice lifecycle mismatch");
  }
  const money = invoiceMoney(
    row.total_amount,
    row.amount_paid,
    status,
    "reminder invoice",
  );
  return {
    id: id(row.id, "reminder id"),
    tenant_id: tenantId,
    organization_id: nullableId(row.organization_id, "reminder organization"),
    student_id: id(row.student_id, "reminder student id"),
    total_amount: money.total,
    amount_paid: money.paid,
    status,
    currency: isoCurrency(row.currency, "reminder currency"),
    due_date: calendarDay(row.due_date, "reminder due date"),
    student: {
      organization_id: id(student.organization_id, "student organization"),
      first_name: text(student.first_name, "student first name"),
      last_name: text(student.last_name, "student last name"),
      profile: profile(student.profile, "student profile"),
    },
  };
}

export async function fetchFinanceReminderInvoice(
  client: FinanceMaterializationClient,
  invoiceId: string,
  tenantId: string,
): Promise<ReminderInvoiceMaterialization | null> {
  const data = await requireAppliedSchema(
    "finance-reminder-invoice-materialization",
    "20260826090000_finance_relation_coherence_materializations.sql",
    () =>
      client.rpc("materialize_finance_reminder_invoice", {
        p_invoice_id: invoiceId,
        p_tenant_id: tenantId,
      }),
  );
  if (data === null) return null;
  const row = reminderInvoice(data, tenantId);
  if (row.id !== invoiceId) {
    throw new Error("reminder invoice identity mismatch");
  }
  if (
    row.organization_id !== null &&
    row.organization_id !== row.student.organization_id
  ) {
    throw new Error("reminder organization mismatch");
  }
  return row;
}

function receiptPayment(
  value: unknown,
  tenantId: string,
): ReceiptPaymentMaterialization {
  const row = object(value, "receipt payment");
  keys(row, [
    "id",
    "tenant_id",
    "amount",
    "currency",
    "payment_method",
    "payment_reference",
    "payment_date",
    "receipt_number",
    "student_id",
    "status",
    "student",
  ], "receipt payment");
  if (id(row.tenant_id, "receipt tenant") !== tenantId) {
    throw new Error("receipt payment tenant mismatch");
  }
  const student = object(row.student, "receipt student");
  keys(student, [
    "first_name",
    "last_name",
    "admission_number",
    "profile_id",
    "organization_id",
  ], "receipt student");
  return {
    id: id(row.id, "receipt id"),
    tenant_id: tenantId,
    amount: exactMoney(row.amount, "receipt amount"),
    currency: isoCurrency(row.currency, "receipt currency"),
    payment_method: text(row.payment_method, "receipt method"),
    payment_reference: nullableText(row.payment_reference, "receipt reference"),
    payment_date: calendarDay(row.payment_date, "receipt date"),
    receipt_number: text(row.receipt_number, "receipt number"),
    student_id: id(row.student_id, "receipt student id"),
    status: (() => {
      const status = text(row.status, "receipt status");
      if (!new Set(["completed", "refunded", "disputed"]).has(status)) {
        throw new Error("receipt payment lifecycle mismatch");
      }
      return status;
    })(),
    student: {
      first_name: text(student.first_name, "receipt first name"),
      last_name: text(student.last_name, "receipt last name"),
      admission_number: text(student.admission_number, "receipt admission"),
      profile_id: nullableId(student.profile_id, "receipt profile"),
      organization_id: id(student.organization_id, "receipt organization"),
    },
  };
}

export async function fetchFinanceReceiptPayment(
  client: FinanceMaterializationClient,
  paymentId: string,
  tenantId: string,
): Promise<ReceiptPaymentMaterialization | null> {
  const data = await requireAppliedSchema(
    "finance-receipt-payment-materialization",
    "20260826090000_finance_relation_coherence_materializations.sql",
    () =>
      client.rpc("materialize_finance_receipt_payment", {
        p_payment_id: paymentId,
        p_tenant_id: tenantId,
      }),
  );
  if (data === null) return null;
  const row = receiptPayment(data, tenantId);
  if (row.id !== paymentId) {
    throw new Error("receipt payment identity mismatch");
  }
  return row;
}

function reminderCandidate(
  value: unknown,
  tenantId: string,
): ReminderCandidateMaterialization {
  const row = object(value, "reminder candidate");
  keys(row, [
    "id",
    "tenant_id",
    "total_amount",
    "amount_paid",
    "currency",
    "due_date",
    "student_id",
    "student",
  ], "reminder candidate");
  if (id(row.tenant_id, "candidate tenant") !== tenantId) {
    throw new Error("reminder candidate tenant mismatch");
  }
  const student = object(row.student, "candidate student");
  keys(student, [
    "first_name",
    "last_name",
    "guardian_phone",
    "guardian_email",
    "profile",
  ], "candidate student");
  const money = invoiceMoney(
    row.total_amount,
    row.amount_paid,
    null,
    "reminder candidate",
  );
  return {
    id: id(row.id, "candidate id"),
    tenant_id: tenantId,
    total_amount: money.total,
    amount_paid: money.paid,
    currency: isoCurrency(row.currency, "candidate currency"),
    due_date: calendarDay(row.due_date, "candidate due date"),
    student_id: id(row.student_id, "candidate student id"),
    student: {
      first_name: text(student.first_name, "candidate first name"),
      last_name: text(student.last_name, "candidate last name"),
      guardian_phone: nullableText(student.guardian_phone, "guardian phone"),
      guardian_email: nullableText(student.guardian_email, "guardian email"),
      profile: profile(student.profile, "candidate profile"),
    },
  };
}

function feeReport(value: unknown, tenantId: string): FeeReportMaterialization {
  const row = object(value, "fee report row");
  keys(row, [
    "id",
    "tenant_id",
    "amount",
    "currency",
    "metadata",
    "status",
    "deleted_at",
    "payment_date",
    "created_at",
    "student",
  ], "fee report row");
  if (id(row.tenant_id, "fee tenant") !== tenantId) {
    throw new Error("fee tenant mismatch");
  }
  if (row.status !== "completed" || row.deleted_at !== null) {
    throw new Error("fee lifecycle mismatch");
  }
  const student = object(row.student, "fee student");
  keys(
    student,
    ["first_name", "last_name", "tenant_id", "organization_id"],
    "fee student",
  );
  if (id(student.tenant_id, "fee student tenant") !== tenantId) {
    throw new Error("fee student tenant mismatch");
  }
  return {
    id: id(row.id, "fee id"),
    tenant_id: tenantId,
    amount: exactMoney(row.amount, "fee amount"),
    currency: isoCurrency(row.currency, "fee currency"),
    metadata: row.metadata === null
      ? null
      : object(row.metadata, "fee metadata"),
    status: "completed",
    deleted_at: null,
    payment_date: calendarDay(row.payment_date, "fee payment date"),
    created_at: timestamp(row.created_at, "fee created at"),
    student: {
      first_name: text(student.first_name, "fee first name"),
      last_name: text(student.last_name, "fee last name"),
      tenant_id: tenantId,
      organization_id: id(student.organization_id, "fee organization"),
    },
  };
}

function invoiceReport(
  value: unknown,
  tenantId: string,
): InvoiceReportMaterialization {
  const row = object(value, "invoice report row");
  keys(row, [
    "id",
    "tenant_id",
    "student_id",
    "issue_date",
    "status",
    "deleted_at",
    "total_amount",
    "amount_paid",
    "currency",
    "student",
  ], "invoice report row");
  if (id(row.tenant_id, "invoice tenant") !== tenantId) {
    throw new Error("invoice tenant mismatch");
  }
  const status = text(row.status, "invoice status");
  if (
    !new Set(["pending", "partial", "overdue", "paid"]).has(status) ||
    row.deleted_at !== null
  ) {
    throw new Error("invoice lifecycle mismatch");
  }
  const studentId = id(row.student_id, "invoice student id");
  const student = object(row.student, "invoice student");
  keys(student, ["id", "organization_id"], "invoice student");
  if (id(student.id, "joined student id") !== studentId) {
    throw new Error("invoice student mismatch");
  }
  const money = invoiceMoney(
    row.total_amount,
    row.amount_paid,
    status,
    "invoice report",
  );
  return {
    id: id(row.id, "invoice id"),
    tenant_id: tenantId,
    student_id: studentId,
    issue_date: calendarDay(row.issue_date, "invoice issue date"),
    status: status as InvoiceReportMaterialization["status"],
    deleted_at: null,
    total_amount: money.total,
    amount_paid: money.paid,
    currency: isoCurrency(row.currency, "invoice currency"),
    student: {
      id: studentId,
      organization_id: id(student.organization_id, "invoice organization"),
    },
  };
}

function envelope<T extends ObjectRow>(
  value: unknown,
  decode: (value: unknown) => T,
  limit: number,
  bindsFilterIdentity: boolean,
) {
  const row = object(value, "finance page");
  keys(row, [
    "rows",
    "generation",
    "cutoff_id",
    "next_after_id",
    "has_more",
    "total",
    ...(bindsFilterIdentity ? ["filter_identity"] : []),
  ], "finance page");
  if (!Array.isArray(row.rows) || row.rows.length > limit) {
    throw new Error("invalid finance page rows");
  }
  const generation = text(row.generation, "page generation");
  if (!GENERATION.test(generation)) throw new Error("invalid page generation");
  const cutoffId = nullableId(row.cutoff_id, "page cutoff");
  const nextAfterId = nullableId(row.next_after_id, "page cursor");
  if (typeof row.has_more !== "boolean") {
    throw new Error("invalid page continuation");
  }
  if (
    typeof row.total !== "number" ||
    !Number.isSafeInteger(row.total) ||
    row.total < 0
  ) {
    throw new Error("invalid page total");
  }
  const total = row.total;
  const filterIdentity = bindsFilterIdentity
    ? text(row.filter_identity, "page filter identity")
    : null;
  if (
    filterIdentity !== null && !FILTER_IDENTITY.test(filterIdentity)
  ) throw new Error("invalid page filter identity");
  const rows = row.rows.map(decode);
  const lastId = rows.at(-1)?.id ?? null;
  if (lastId !== nextAfterId || (row.has_more && rows.length === 0)) {
    throw new Error("page cursor mismatch");
  }
  if (rows.length > total) throw new Error("page exceeds total");
  return {
    rows,
    generation,
    cutoffId,
    nextAfterId,
    hasMore: row.has_more,
    total,
    filterIdentity,
  };
}

function keysetLoader<T extends ObjectRow>(input: {
  invoke: (args: Record<string, unknown>) => Promise<unknown>;
  args: Record<string, unknown>;
  tenantId: string;
  maxPage: number;
  context: string;
  decode: (value: unknown, tenantId: string) => T;
  bindsFilterIdentity?: boolean;
}) {
  let afterId: string | null = null;
  let cutoffId: string | null = null;
  let generation: string | null = null;
  let total: number | null = null;
  let filterIdentity: string | null = null;
  let expectedFrom = 0;
  return async (from: number, to: number) => {
    if (from === 0) {
      afterId = cutoffId = generation = null;
      total = filterIdentity = null;
      expectedFrom = 0;
    }
    const limit = to - from + 1;
    if (from !== expectedFrom || limit < 1 || limit > input.maxPage) {
      throw new Error(`${input.context} requested an invalid continuation`);
    }
    const data = await input.invoke({
      ...input.args,
      p_after_id: afterId,
      p_cutoff_id: cutoffId,
      p_generation: generation,
      p_limit: limit,
      ...(input.bindsFilterIdentity
        ? { p_filter_identity: filterIdentity }
        : {}),
    });
    const page = envelope(
      data,
      (row) => input.decode(row, input.tenantId),
      limit,
      input.bindsFilterIdentity === true,
    );
    if (generation !== null && page.generation !== generation) {
      throw new Error(`${input.context} generation changed`);
    }
    if (cutoffId !== null && page.cutoffId !== cutoffId) {
      throw new Error(`${input.context} cutoff changed`);
    }
    if (total !== null && page.total !== total) {
      throw new Error(`${input.context} total changed`);
    }
    if (
      filterIdentity !== null && page.filterIdentity !== filterIdentity
    ) throw new Error(`${input.context} filter identity changed`);
    let previousId = afterId;
    for (const row of page.rows) {
      if (
        (previousId !== null && row.id <= previousId) ||
        (page.cutoffId !== null && row.id > page.cutoffId)
      ) throw new Error(`${input.context} keyset order changed`);
      previousId = row.id;
    }
    if (page.rows.length > 0 && page.cutoffId === null) {
      throw new Error(`${input.context} omitted its cutoff`);
    }
    const delivered = expectedFrom + page.rows.length;
    if (page.hasMore !== (delivered < page.total)) {
      throw new Error(`${input.context} continuation is not truthful`);
    }
    afterId = page.nextAfterId;
    cutoffId = page.cutoffId;
    generation = page.generation;
    total = page.total;
    filterIdentity = page.filterIdentity;
    expectedFrom += page.rows.length;
    return { data: page.rows, error: null };
  };
}

export function financeReminderPageLoader(
  client: FinanceMaterializationClient,
  tenantId: string,
  dueDate: string,
) {
  return keysetLoader<ReminderCandidateMaterialization>({
    invoke: (args) =>
      requireAppliedSchema(
        "finance-reminder-page-materialization",
        "20260826090000_finance_relation_coherence_materializations.sql",
        () => client.rpc("materialize_finance_reminder_invoice_page", args),
      ),
    args: { p_tenant_id: tenantId, p_due_date: dueDate },
    tenantId,
    maxPage: 100,
    context: "Reminder candidate materialization",
    decode: (value, candidateTenant) => {
      const row = reminderCandidate(value, candidateTenant);
      if (row.due_date !== dueDate) {
        throw new Error("Reminder candidate due-date scope mismatch");
      }
      return row;
    },
  });
}

export function financeReportPageLoader(
  client: FinanceMaterializationClient,
  input: {
    tenantId: string;
    reportType: "fee_collection" | "financial";
    organizationIds: string[] | null;
    studentId: string | null;
    startDate: string | null;
    endDate: string | null;
  },
) {
  const tenantId = input.tenantId;
  const reportType = input.reportType;
  const organizationIds = input.organizationIds === null
    ? null
    : Object.freeze([...new Set(input.organizationIds)].sort());
  const organizationScope = organizationIds === null
    ? null
    : new Set<string>(organizationIds);
  const studentId = input.studentId;
  const startDate = input.startDate;
  const endDate = input.endDate;
  const decode = reportType === "fee_collection" ? feeReport : invoiceReport;
  return keysetLoader<FeeReportMaterialization | InvoiceReportMaterialization>({
    invoke: (args) =>
      requireAppliedSchema(
        "finance-report-page-materialization",
        "20260826090000_finance_relation_coherence_materializations.sql",
        () => client.rpc("materialize_finance_report_page", args),
      ),
    args: {
      p_tenant_id: tenantId,
      p_report_type: reportType,
      p_organization_ids: organizationIds,
      p_student_id: studentId,
      p_start_date: startDate,
      p_end_date: endDate,
    },
    tenantId,
    maxPage: 1000,
    context: "Finance report materialization",
    bindsFilterIdentity: true,
    decode: (value, reportTenant) => {
      const row = decode(value, reportTenant);
      if (
        organizationScope !== null &&
        !organizationScope.has(row.student.organization_id)
      ) throw new Error("Finance report organization scope mismatch");
      return row;
    },
  });
}
