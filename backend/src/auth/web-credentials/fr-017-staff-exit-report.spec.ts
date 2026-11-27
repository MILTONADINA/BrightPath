import {
  buildStaffExitReport,
  V1_EXIT_ITEMS,
} from './staff-exit-report.helper';

const statusOf = (
  lines: ReturnType<typeof buildStaffExitReport>,
  item: string,
) => lines.find((line) => line.item === item)?.status;

describe('FR-017 staff exit revokes grants and sessions and reports each item separately', () => {
  it('a committed exit reports grant, device-session and BFF-session revocation as done', () => {
    const lines = buildStaffExitReport({
      committed: true,
      hadIdentity: true,
      sessionsInScope: true,
      bff: 'REVOKED',
    });
    expect(Array.from(V1_EXIT_ITEMS).length).toBeGreaterThan(0);
    for (const item of V1_EXIT_ITEMS)
      expect(statusOf(lines, item)).toBe('DONE');
  });

  it('asset, handover, retention, document and payroll items are reported separately and never as done in V1', () => {
    const lines = buildStaffExitReport({
      committed: true,
      hadIdentity: true,
      sessionsInScope: true,
      bff: 'REVOKED',
    });
    for (const item of [
      'ASSET_RETURN',
      'HANDOVER',
      'RETENTION',
      'DOCUMENT_ACCESS',
      'PAYROLL_RECOVERY',
    ]) {
      expect(statusOf(lines, item)).toBe('NOT_IN_PROFILE');
    }
    expect(new Set(lines.map((l) => l.item)).size).toBe(lines.length);
  });

  it('under interruption every V1 item is INTERRUPTED, none reported done', () => {
    const lines = buildStaffExitReport({
      committed: false,
      hadIdentity: true,
      sessionsInScope: true,
      bff: null,
    });
    expect(Array.from(V1_EXIT_ITEMS).length).toBeGreaterThan(0);
    for (const item of V1_EXIT_ITEMS)
      expect(statusOf(lines, item)).toBe('INTERRUPTED');
  });

  it('a school-scoped actor that cannot end tenant sessions reports sessions as not required, grants done', () => {
    const lines = buildStaffExitReport({
      committed: true,
      hadIdentity: true,
      sessionsInScope: false,
      bff: null,
    });
    expect(statusOf(lines, 'GRANT_REVOCATION')).toBe('DONE');
    expect(statusOf(lines, 'DEVICE_SESSION_REVOCATION')).toBe('NOT_REQUIRED');
    expect(statusOf(lines, 'BFF_SESSION_REVOCATION')).toBe('NOT_REQUIRED');
  });

  it('a staff row without a login identity has nothing to revoke', () => {
    const lines = buildStaffExitReport({
      committed: true,
      hadIdentity: false,
      sessionsInScope: false,
      bff: null,
    });
    expect(Array.from(V1_EXIT_ITEMS).length).toBeGreaterThan(0);
    for (const item of V1_EXIT_ITEMS)
      expect(statusOf(lines, item)).toBe('NOT_REQUIRED');
  });
});

describe('BP-SESSION-REVOKE-001 FR-017 effective exit', () => {
  it('BP-SESSION-REVOKE-001 FR-017: staff exit is grant plus session revocation and every other item is reported separately, INTERRUPTED under interruption', () => {
    const done = buildStaffExitReport({
      committed: true,
      hadIdentity: true,
      sessionsInScope: true,
      bff: 'REVOKED',
    });
    for (const item of V1_EXIT_ITEMS) expect(statusOf(done, item)).toBe('DONE');
    for (const item of [
      'ASSET_RETURN',
      'HANDOVER',
      'RETENTION',
      'DOCUMENT_ACCESS',
      'PAYROLL_RECOVERY',
    ]) {
      expect(statusOf(done, item)).toBe('NOT_IN_PROFILE');
    }
    expect(new Set(done.map((l) => l.item)).size).toBe(done.length);
    const cut = buildStaffExitReport({
      committed: false,
      hadIdentity: true,
      sessionsInScope: true,
      bff: null,
    });
    for (const item of V1_EXIT_ITEMS)
      expect(statusOf(cut, item)).toBe('INTERRUPTED');
    expect(cut.some((l) => l.status === 'DONE')).toBe(false);
  });
});
