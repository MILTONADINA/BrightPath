/**
 * Feature 18 portal client: settlements, corrections, ledger reports and
 * exports through the same-origin `/api` BFF (`backendApi`) only.
 *
 * - Every effectful call sends its intent id in the body and the
 *   `Idempotency-Key` header (FR-003); the caller keeps the intent so a retry
 *   of the same request reuses it.
 * - Nothing is queued, cached or replayed (FR-006). When the browser is
 *   offline the call is not sent at all and reports an offline failure.
 * - Every response is checked before use; a failure is classified once, and a
 *   mutation with no readable response is reported as indeterminate.
 *
 * Aid, payment-plan and collection operations are deliberately absent: they
 * are disabled in the first profile (FR-005, FR-013).
 */
import { backendApi } from '../../backend-api-client';
import {
  classifyFinanceAdjustmentsError,
  offlineFailure,
  type FinanceAdjustmentsFailure,
} from './errors';
import { intentRequestConfig } from './intent';
import {
  parseCorrection,
  parseCorrectionDetail,
  parseCorrectionList,
  parseExport,
  parseExportSnapshot,
  parseReport,
  parseSettlement,
} from './wire-parse-helper';
import {
  SETTLEMENT_NAMESPACE,
  type CorrectionDetail,
  type CorrectionListPage,
  type CorrectionListQuery,
  type CorrectionRecord,
  type DecideCorrectionInput,
  type ExportRecord,
  type ExportSnapshot,
  type GenerateExportInput,
  type LedgerReport,
  type LedgerReportQuery,
  type PrepareCorrectionInput,
  type RecordSettlementInput,
  type ReportKind,
  type SettlementRecord,
} from './types';

export type FinanceAdjustmentsResult<T> =
  | { ok: true; value: T }
  | { ok: false; failure: FinanceAdjustmentsFailure };

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function call<T>(
  effectful: boolean,
  send: () => Promise<{ data: unknown }>,
  parse: (data: unknown) => T,
): Promise<FinanceAdjustmentsResult<T>> {
  if (isOffline()) return { ok: false, failure: offlineFailure() };
  try {
    const response = await send();
    return { ok: true, value: parse(response.data) };
  } catch (error) {
    return { ok: false, failure: classifyFinanceAdjustmentsError(error, { effectful }) };
  }
}

const UUID_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path ids are checked locally so no free text is ever placed in a URL. */
function isPathId(id: string): boolean {
  return UUID_PATH.test(id);
}

/** A malformed id is a local validation failure: nothing is sent. */
function invalidId<T>(): Promise<FinanceAdjustmentsResult<T>> {
  return Promise.resolve({
    ok: false,
    failure: { kind: 'validation', code: 'CLIENT.INVALID_ID', requestId: null, details: null },
  });
}

export function recordManualSettlement(
  input: RecordSettlementInput,
  intentId: string,
): Promise<FinanceAdjustmentsResult<SettlementRecord>> {
  const body = {
    ...input,
    intent_id: intentId,
    reference_namespace: SETTLEMENT_NAMESPACE[input.kind],
  };
  return call(
    true,
    () => backendApi.post('/finance/settlements/manual', body, intentRequestConfig(intentId)),
    parseSettlement,
  );
}

export function getSettlement(id: string): Promise<FinanceAdjustmentsResult<SettlementRecord>> {
  if (!isPathId(id)) return invalidId();
  return call(false, () => backendApi.get(`/finance/settlements/${id}`), parseSettlement);
}

export function prepareCorrection(
  input: PrepareCorrectionInput,
  intentId: string,
): Promise<FinanceAdjustmentsResult<CorrectionRecord>> {
  const body = { ...input, intent_id: intentId };
  return call(
    true,
    () => backendApi.post('/finance/corrections', body, intentRequestConfig(intentId)),
    parseCorrection,
  );
}

export function decideCorrection(
  correctionId: string,
  input: DecideCorrectionInput,
  intentId: string,
): Promise<FinanceAdjustmentsResult<CorrectionRecord>> {
  if (!isPathId(correctionId)) return invalidId();
  const body = { ...input, intent_id: intentId };
  return call(
    true,
    () =>
      backendApi.post(
        `/finance/corrections/${correctionId}/approve`,
        body,
        intentRequestConfig(intentId),
      ),
    parseCorrection,
  );
}

/** Keyset page of corrections in the caller's school (read-only, never cached). */
export function listCorrections(
  query: CorrectionListQuery,
): Promise<FinanceAdjustmentsResult<CorrectionListPage>> {
  const params: Record<string, string | number> = {
    limit: Math.max(1, Math.min(query.limit ?? 25, 100)),
  };
  if (query.status) params.status = query.status;
  if (query.after) {
    if (!isPathId(query.after)) return invalidId();
    params.after = query.after;
  }
  return call(false, () => backendApi.get('/finance/corrections', { params }), parseCorrectionList);
}

/** One correction with its source's current remaining value (read-only). */
export function getCorrection(id: string): Promise<FinanceAdjustmentsResult<CorrectionDetail>> {
  if (!isPathId(id)) return invalidId();
  return call(false, () => backendApi.get(`/finance/corrections/${id}`), parseCorrectionDetail);
}

export function getLedgerReport(
  kind: ReportKind,
  query: LedgerReportQuery,
): Promise<FinanceAdjustmentsResult<LedgerReport>> {
  const params: Record<string, string | number> = { limit: Math.min(query.limit ?? 25, 100) };
  if (query.as_of) params.as_of = query.as_of;
  if (query.after) params.after = query.after;
  if (query.payer_ref) params.payer_ref = query.payer_ref;
  if (query.student_id) params.student_id = query.student_id;
  return call(
    false,
    () => backendApi.get(`/finance/ledger-reports/${encodeURIComponent(kind)}`, { params }),
    parseReport,
  );
}

export function generateExport(
  input: GenerateExportInput,
  intentId: string,
): Promise<FinanceAdjustmentsResult<ExportRecord>> {
  const body = { ...input, intent_id: intentId };
  return call(
    true,
    () => backendApi.post('/finance/exports', body, intentRequestConfig(intentId)),
    parseExport,
  );
}

/** Fetches the snapshot bytes for one download. The result is never stored. */
export function getExportSnapshot(id: string): Promise<FinanceAdjustmentsResult<ExportSnapshot>> {
  if (!isPathId(id)) return invalidId();
  return call(false, () => backendApi.get(`/finance/exports/${id}`), parseExportSnapshot);
}

export function revokeExport(
  id: string,
  intentId: string,
): Promise<FinanceAdjustmentsResult<ExportRecord>> {
  if (!isPathId(id)) return invalidId();
  return call(
    true,
    () =>
      backendApi.post(
        `/finance/exports/${id}/revoke`,
        { intent_id: intentId },
        intentRequestConfig(intentId),
      ),
    parseExport,
  );
}
