export interface SingleRowWriteResult {
  data: { id?: string } | null;
  error: unknown;
}

export function deliveryLogWriteConfirmed(
  result: SingleRowWriteResult,
): boolean {
  return result.error == null &&
    typeof result.data?.id === "string" &&
    result.data.id.length > 0;
}
