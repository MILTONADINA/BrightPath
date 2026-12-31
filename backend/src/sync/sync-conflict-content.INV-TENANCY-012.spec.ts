/**
 * INV-TENANCY-012 (ledger BM-239): a caller with no tenant is refused before
 * the conflict read rule queries anything; the tenant is never coerced to ''.
 */
import { ForbiddenException, type CallHandler } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, of } from 'rxjs';
import { SyncConflictContentInterceptor } from './sync-conflict-content.interceptor';

describe('INV-TENANCY-012: sync conflict content', () => {
  it('refuses a tenant-less caller and reads no record', async () => {
    const findFirst = jest.fn();
    const moduleRef = {
      get: () => ({ grades: { findFirst }, attendance_records: { findFirst } }),
    };
    const context = new ExecutionContextHost([
      { user: { sub: 'actor', tenant_id: undefined } },
    ]);
    const next: CallHandler = {
      handle: () => of({ server_version: { id: 'record' } }),
    };

    const answer = new SyncConflictContentInterceptor(
      moduleRef as never,
    ).intercept(context, next);

    await expect(lastValueFrom(answer)).rejects.toThrow(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
