import { InternalServerErrorException } from '@nestjs/common';

export interface ReportDeliveryFile {
  studentId: string;
  storagePath: string;
  downloadUrl: string;
}

export interface ReportDeliveryResult {
  count: number;
  urls: string[];
  files: ReportDeliveryFile[];
  pdfUrl?: string;
}

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

/** Fail closed before a report job can be persisted as completed. */
export function assertReportDeliveryResult(
  value: unknown,
): ReportDeliveryResult {
  if (!value || typeof value !== 'object') {
    throw new InternalServerErrorException(
      'Report job produced no durable delivery result',
    );
  }

  const result = value as Partial<ReportDeliveryResult>;
  const files = result.files;
  const urls = result.urls;
  if (
    !Number.isInteger(result.count) ||
    (result.count ?? -1) < 0 ||
    !Array.isArray(files) ||
    !Array.isArray(urls) ||
    result.count !== files.length ||
    result.count !== urls.length ||
    !files.every(
      (file) =>
        file &&
        isNonEmptyString(file.studentId) &&
        isNonEmptyString(file.storagePath) &&
        isNonEmptyString(file.downloadUrl),
    ) ||
    !urls.every(isNonEmptyString)
  ) {
    throw new InternalServerErrorException(
      'Report job produced an incomplete delivery result',
    );
  }

  return result as ReportDeliveryResult;
}
