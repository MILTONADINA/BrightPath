import { backendApi } from '@/lib/api/backend-api-client';

export interface BulkReportDeliveryFile {
  studentId: string;
  storagePath: string;
  downloadUrl: string;
}

export interface BulkReportDeliveryResult {
  count: number;
  urls: string[];
  files: BulkReportDeliveryFile[];
}

export type ReportJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface BulkReportJobResult {
  jobId: string;
  status: ReportJobStatus;
  result: BulkReportDeliveryResult | null;
  error: string | null;
}

const isString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

function parseDelivery(value: unknown): BulkReportDeliveryResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Completed report job has no delivery result');
  }
  const result = value as Partial<BulkReportDeliveryResult>;
  if (
    !Number.isInteger(result.count) ||
    (result.count ?? -1) < 0 ||
    !Array.isArray(result.urls) ||
    !Array.isArray(result.files) ||
    result.count !== result.urls.length ||
    result.count !== result.files.length ||
    !result.urls.every(isString) ||
    !result.files.every(
      (file) =>
        file &&
        isString(file.studentId) &&
        isString(file.storagePath) &&
        isString(file.downloadUrl),
    )
  ) {
    throw new Error('Completed report job has an incomplete delivery result');
  }
  return result as BulkReportDeliveryResult;
}

function parseJob(value: unknown): BulkReportJobResult {
  if (!value || typeof value !== 'object') {
    throw new Error('Invalid report job response');
  }
  const job = value as Partial<BulkReportJobResult>;
  if (
    !isString(job.jobId) ||
    !['pending', 'processing', 'completed', 'failed'].includes(job.status ?? '')
  ) {
    throw new Error('Invalid report job response');
  }
  return {
    jobId: job.jobId,
    status: job.status as ReportJobStatus,
    result: job.status === 'completed' ? parseDelivery(job.result) : null,
    error:
      job.status === 'failed'
        ? job.error || 'Report generation failed without details'
        : null,
  };
}

export async function fetchBulkReportJobResult(
  jobId: string,
): Promise<BulkReportJobResult> {
  const { data } = await backendApi.get(`/queues/jobs/${jobId}/result`);
  const payload =
    data && typeof data === 'object' && 'data' in data
      ? (data as { data: unknown }).data
      : data;
  return parseJob(payload);
}

export function downloadBulkReportFiles(
  result: BulkReportDeliveryResult,
): void {
  result.files.forEach((file) => {
    const link = document.createElement('a');
    link.href = file.downloadUrl;
    link.download = `report-card-${file.studentId}.pdf`;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
}
