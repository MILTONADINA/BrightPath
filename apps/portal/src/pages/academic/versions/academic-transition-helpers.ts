import { academicFailure } from '@/lib/api/academic-versions';

export function academicTransitionFailure(error: unknown) {
  const failure = academicFailure(error);
  return {
    unknown: failure.kind === 'offline',
    message: failure.kind === 'offline'
      ? 'We could not confirm the new version. Check again with the same entries and intent.'
      : failure.kind === 'conflict'
        ? 'This version changed since you reviewed it. Your draft is kept. Reload to review the current version before trying again.'
        : `${failure.code ?? 'Request refused'}: ${failure.message} Your draft is kept.`,
  };
}

export function requiredValue(values: Record<string, string>, name: string, max = 255) {
  const value = values[name]?.trim() ?? '';
  if (!value || value.length > max) throw new Error(`Enter ${name} (1–${max} characters).`);
  return value;
}

export function uuidValue(values: Record<string, string>, name: string) {
  const value = requiredValue(values, name);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error(`Enter ${name} as a UUID.`);
  }
  return value;
}

export function dateValue(values: Record<string, string>, name: string) {
  const value = requiredValue(values, name, 10);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`Enter ${name} as a valid YYYY-MM-DD date.`);
  }
  return value;
}

export function codeValue(values: Record<string, string>, name: string) {
  const value = requiredValue(values, name, 32);
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error(`Enter ${name} with letters, digits, _ or -.`);
  return value;
}

/** Local validation errors are definitive, not lost HTTP responses. */
export function withLocalValidation<T>(build: () => T, send: (body: T) => Promise<{ version_no: number; id: string }>) {
  let body: T;
  try { body = build(); } catch (cause) {
    return Promise.reject({ response: { status: 422, data: { message: cause instanceof Error ? cause.message : 'Check the values.' } } });
  }
  return send(body);
}
