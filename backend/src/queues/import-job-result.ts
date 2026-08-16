export interface ImportJobResult {
  success: number;
  failed: number;
  errors: Array<{ row: number; error: string }>;
}

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0;

/** Validate the processor-owned result before it becomes durable audit input. */
export function assertImportJobResult(value: unknown): ImportJobResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Import processor returned no result');
  }
  const result = value as Record<string, unknown>;
  if (
    !isCount(result.success) ||
    !isCount(result.failed) ||
    !Array.isArray(result.errors)
  ) {
    throw new Error('Import processor returned an invalid result');
  }
  return {
    success: result.success,
    failed: result.failed,
    errors: result.errors as Array<{ row: number; error: string }>,
  };
}

export function importAuditFromPayload(payload: unknown): {
  importType: string;
  fileName: string;
  result: ImportJobResult;
} {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Completed import job has no durable payload');
  }
  const data = payload as Record<string, unknown>;
  const importType = data.entityType;
  if (!['students', 'staff', 'grades'].includes(String(importType))) {
    throw new Error('Completed import job has an invalid entity type');
  }
  return {
    importType: String(importType),
    fileName:
      typeof data.fileName === 'string' && data.fileName.trim()
        ? data.fileName.slice(0, 255)
        : 'Server import job',
    result: assertImportJobResult(data.result),
  };
}
