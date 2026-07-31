export interface StatusWriteResult {
  data: Array<{ id?: string }> | null;
  error: unknown;
}

export function statusWriteConfirmed(result: StatusWriteResult): boolean {
  return result.error == null &&
    Array.isArray(result.data) &&
    result.data.some((row) => typeof row.id === "string" && row.id.length > 0);
}
