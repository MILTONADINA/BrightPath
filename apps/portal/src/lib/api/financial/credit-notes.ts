import { backendApi } from "../backend-api-client";
import { unwrapPage } from "../pagination";
import { exactMoneyMinorUnits } from "@/lib/exact-money";
import {
  firstPageMatchesMeta,
  hasUniqueWireIds,
  isWireCalendarDate,
  isWireCurrency,
  isWireIsoDateTime,
  isWireRecord,
  isWireUuid,
  pageLengthFitsMeta,
} from "./wire-response-validation";

export interface CreditNote {
  id: string;
  student_id: string;
  refund_id: string | null;
  amount: string;
  remaining_balance: string;
  currency: string;
  reason: string | null;
  status: "active";
  expires_at: string | null;
  created_at: string;
}

export interface ApplyCreditNoteInput {
  creditNoteId: string;
  invoiceId: string;
  amount: string;
  clientRequestId: string;
}

export interface CreditNoteApplicationResult {
  success: true;
  applicationId: string;
  newBalance: string;
  currency: string;
  creditNoteStatus: "active" | "used";
  replayed: boolean;
}

export interface CreditNotesPage {
  data: CreditNote[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    generation: string;
  };
}

function isRequiredNullableUuid(value: Record<string, unknown>, key: string): boolean {
  return key in value && (value[key] === null || isWireUuid(value[key]));
}

function isRequiredNullableString(value: Record<string, unknown>, key: string): boolean {
  return key in value && (value[key] === null || typeof value[key] === "string");
}

function isRequiredNullableDate(value: Record<string, unknown>, key: string): boolean {
  return key in value && (value[key] === null || isWireCalendarDate(value[key]));
}

function isCreditNote(value: unknown, requestedStudentId: string): value is CreditNote {
  if (!isWireRecord(value)) return false;
  const amount = exactMoneyMinorUnits(value.amount);
  const remaining = exactMoneyMinorUnits(value.remaining_balance);
  return (
    isWireUuid(value.id) &&
    isWireUuid(value.student_id) &&
    value.student_id === requestedStudentId &&
    isRequiredNullableUuid(value, "refund_id") &&
    typeof value.amount === "string" &&
    /^(?:0|[1-9]\d*)\.\d{2}$/.test(value.amount) &&
    amount !== null &&
    typeof value.remaining_balance === "string" &&
    /^(?:0|[1-9]\d*)\.\d{2}$/.test(value.remaining_balance) &&
    remaining !== null &&
    remaining <= amount &&
    isWireCurrency(value.currency) &&
    isRequiredNullableString(value, "reason") &&
    value.status === "active" &&
    isRequiredNullableDate(value, "expires_at") &&
    isWireIsoDateTime(value.created_at)
  );
}

function isCreditNoteApplicationResult(
  value: unknown,
): value is CreditNoteApplicationResult {
  return (
    isWireRecord(value) &&
    value.success === true &&
    isWireUuid(value.applicationId) &&
    typeof value.newBalance === "string" &&
    /^(?:0|[1-9]\d*)\.\d{2}$/.test(value.newBalance) &&
    isWireCurrency(value.currency) &&
    (value.creditNoteStatus === "active" || value.creditNoteStatus === "used") &&
    typeof value.replayed === "boolean"
  );
}

export async function fetchCreditNotes(
  studentId: string,
  params: { limit?: number; after?: string } = {},
): Promise<CreditNotesPage> {
  const page = unwrapPage(
    await backendApi.get<CreditNote[]>("/finance/credit-notes", {
      params: {
        studentId,
        limit: params.limit ?? 25,
        ...(params.after ? { after: params.after } : {}),
      },
    }),
  );
  const meta = page.meta as Record<string, unknown> | undefined;
  const cursorValid =
    meta?.nextCursor === null ||
    (typeof meta?.nextCursor === "string" &&
      meta.nextCursor.length > 0 &&
      meta.nextCursor.length <= 4096);
  if (
    !Array.isArray(page.data) ||
    !hasUniqueWireIds(page.data) ||
    !page.data.every((row) => isCreditNote(row, studentId)) ||
    !meta ||
    typeof meta.total !== "number" ||
    !Number.isSafeInteger(meta.total) ||
    meta.total < 0 ||
    typeof meta.limit !== "number" ||
    !Number.isSafeInteger(meta.limit) ||
    meta.limit < 1 ||
    meta.limit > 100 ||
    !pageLengthFitsMeta(
      page.data,
      meta as { limit: number; total: number },
    ) ||
    typeof meta.hasMore !== "boolean" ||
    !cursorValid ||
    meta.hasMore !== (typeof meta.nextCursor === "string") ||
    typeof meta.generation !== "string" ||
    !/^[a-f0-9]{32}$/.test(meta.generation) ||
    (!params.after &&
      !firstPageMatchesMeta(
        page.data,
        meta as { hasMore: boolean; limit: number; total: number },
      ))
  ) {
    throw new Error("Credit-note list omitted its authoritative page contract");
  }
  return {
    data: page.data,
    meta: {
      total: meta.total,
      limit: meta.limit,
      hasMore: meta.hasMore,
      nextCursor: meta.nextCursor as string | null,
      generation: meta.generation,
    },
  };
}

export async function applyCreditNote(
  input: ApplyCreditNoteInput,
): Promise<CreditNoteApplicationResult> {
  const { creditNoteId, ...body } = input;
  const { data } = await backendApi.post<CreditNoteApplicationResult>(
    `/finance/credit-notes/${creditNoteId}/apply`,
    body,
  );
  if (!isCreditNoteApplicationResult(data)) {
    throw new Error("Invalid credit-note application response");
  }
  return data;
}
