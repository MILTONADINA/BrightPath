import { unavailable } from './access-governance';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function policyAllows(
  values: unknown,
  list: string,
  value: string,
): boolean {
  return (
    record(values) &&
    Array.isArray(values[list]) &&
    values[list].includes(value)
  );
}
export function receiptTarget(request: string): unknown {
  const decoded: unknown = JSON.parse(request);
  if (!record(decoded) || !record(decoded.input))
    unavailable('LMS.ACCESS.RECEIPT_INVALID');
  return decoded.input.target;
}
export function activeDecision(
  row: { state: string; effective_from: Date; effective_until: Date },
  now: Date,
): boolean {
  return (
    row.state === 'approved' &&
    row.effective_from <= now &&
    now < row.effective_until
  );
}
export function evidenceIsClear(request: string): boolean {
  const target = receiptTarget(request);
  return record(target) && target.evidenceState === 'clear';
}
