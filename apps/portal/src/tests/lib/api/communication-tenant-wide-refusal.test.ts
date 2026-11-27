import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { isSchoolScopedRefusal } from '@/lib/api/communication/tenant-wide-refusal';

const MESSAGE = 'Tenant-wide authority is required to administer communication settings';

const axiosError = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', String(status), config, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config,
  });
};

const envelope = (message: unknown) => ({ success: false, data: null, error: { code: 'FORBIDDEN', message } });

describe('isSchoolScopedRefusal', () => {
  it('is true for a 403 whose envelope carries the tenant-wide message', () => {
    expect(isSchoolScopedRefusal(axiosError(403, envelope(MESSAGE)))).toBe(true);
  });

  it('is false for a non-403 status carrying the tenant-wide message', () => {
    expect(isSchoolScopedRefusal(axiosError(401, envelope(MESSAGE)))).toBe(false);
    expect(isSchoolScopedRefusal(axiosError(500, envelope(MESSAGE)))).toBe(false);
  });

  it('is false for a 403 with another message', () => {
    expect(isSchoolScopedRefusal(axiosError(403, envelope('Insufficient role')))).toBe(false);
  });

  it('is false for a 403 whose message is not a string', () => {
    expect(isSchoolScopedRefusal(axiosError(403, envelope(['Tenant-wide authority is required'])))).toBe(false);
    expect(isSchoolScopedRefusal(axiosError(403, envelope(undefined)))).toBe(false);
  });

  it('is false for a 403 with a missing or malformed envelope', () => {
    expect(isSchoolScopedRefusal(axiosError(403, {}))).toBe(false);
    expect(isSchoolScopedRefusal(axiosError(403, null))).toBe(false);
    expect(isSchoolScopedRefusal(axiosError(403, 'Forbidden'))).toBe(false);
    expect(isSchoolScopedRefusal(axiosError(403, { error: 'Tenant-wide authority is required' }))).toBe(false);
  });

  it('is false for non-axios errors', () => {
    expect(isSchoolScopedRefusal(new Error(MESSAGE))).toBe(false);
    expect(isSchoolScopedRefusal(undefined)).toBe(false);
  });
});
