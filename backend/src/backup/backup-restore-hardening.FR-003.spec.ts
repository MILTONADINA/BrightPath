import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { RestoreBackupDto } from './dto/restore-backup.dto';
import {
  RESTORE_CONFIRMATION_LITERAL,
  describeRestoreNotUndone,
  requireRestoreIdempotencyKey,
} from './backup-restore-hardening.helper';

const envelope = (confirmation: unknown) => ({
  exportedAt: '2026-01-01T00:00:00Z',
  tenantId: 'aaaaaaaa-1111-4111-8111-111111111111',
  tables: { departments: [] },
  metadata: { version: '1.0', tableCount: 1, totalRecords: 0, complete: true },
  confirmation,
});

describe('FR-003 tenant restore hardening', () => {
  it('FR-003 only the exact typed confirmation literal validates (INV-SEC-013)', async () => {
    const ok = await validate(
      plainToInstance(RestoreBackupDto, envelope(RESTORE_CONFIRMATION_LITERAL)),
    );
    expect(ok).toHaveLength(0);
    for (const bad of [
      true,
      'true',
      'restore_tenant_data',
      ['RESTORE_TENANT_DATA'],
      { v: 1 },
      undefined,
      1,
    ]) {
      const errors = await validate(
        plainToInstance(RestoreBackupDto, envelope(bad)),
      );
      expect(errors.some((e) => e.property === 'confirmation')).toBe(true);
    }
  });

  it('FR-003 a restore without an Idempotency-Key is refused before any work', () => {
    for (const [a, b] of [
      [undefined, undefined],
      ['', undefined],
      ['  ', undefined],
      [[], undefined],
    ] as const) {
      expect(() => requireRestoreIdempotencyKey(a as never, b)).toThrow(
        DomainException,
      );
    }
    expect(requireRestoreIdempotencyKey('k-1', undefined)).toBe('k-1');
    expect(requireRestoreIdempotencyKey(undefined, 'legacy-1')).toBe(
      'legacy-1',
    );
    try {
      requireRestoreIdempotencyKey(undefined, undefined);
    } catch (e) {
      expect((e as DomainException).getStatus()).toBe(400);
      expect((e as DomainException).code).toBe('VALIDATION.FIELD_REQUIRED');
    }
  });

  it('FR-003 the result reports the committed effects the restore did not and could not undo', () => {
    const items = describeRestoreNotUndone(
      ['students', 'grades'],
      ['students', 'grades', 'payments'],
    );
    expect(items.map((i) => i.effectClass)).toEqual([
      'PROVIDER_EFFECTS',
      'DELIVERED_MESSAGES',
      'AUDIT_AND_IDEMPOTENCY_RECORDS',
      'TABLES_OUTSIDE_RESTORE_ALLOWLIST',
    ]);
    expect(items[3].tables).toEqual(['payments']);
    expect(
      describeRestoreNotUndone(['a'], ['a']).map((i) => i.effectClass),
    ).not.toContain('TABLES_OUTSIDE_RESTORE_ALLOWLIST');
  });
});
