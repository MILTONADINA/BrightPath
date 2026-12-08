/** INV-SEC-113: the per-kind parsers and the row-scope binding, as pure functions. */
import {
  admitJobPayload,
  JOB_PAYLOAD_KINDS,
  scopeMismatch,
  type PayloadRow,
} from './job-payload.helper';

const T = '22222222-2222-4222-8222-222222222222';
const S = '77777777-7777-4777-8777-777777777777';
const S2 = '88888888-8888-4888-8888-888888888888';
const U = '44444444-4444-4444-8444-444444444444';

const row = (over: Partial<PayloadRow> = {}): PayloadRow => ({
  queue: 'report',
  name: 'generate-report-card',
  payload: { studentId: U, termId: U, tenantId: T },
  tenant_id: T,
  organization_id: null,
  ...over,
});

describe('INV-SEC-113 job payload helper', () => {
  it('catalogues exactly the kinds the drain can dispatch', () => {
    expect([...JOB_PAYLOAD_KINDS].sort()).toEqual([
      'email/send-bulk-email',
      'email/send-email',
      'email/send-template-email',
      'import/process-import',
      'provider-session-revoke/provider-session-revoke',
      'report/generate-bulk-reports',
      'report/generate-report-card',
      'sms/send-bulk-sms',
      'sms/send-sms',
    ]);
  });

  it('binds the processor tenant to the row, never to the payload spelling', () => {
    const out = admitJobPayload(
      row({ payload: { studentId: U, termId: U, tenantId: T.toUpperCase() } }),
    );
    expect(out).toEqual({
      ok: true,
      admitted: {
        kind: 'tenant',
        queue: 'report',
        data: { studentId: U, termId: U, tenantId: T },
      },
    });
  });

  it('a school named by the payload must equal the row organization', () => {
    const base = { tenantId: T };
    const leaf = { tenant_id: T, organization_id: S };
    expect(scopeMismatch({ ...base, schoolId: S }, leaf)).toBe(false);
    expect(scopeMismatch({ ...base, organizationId: S }, leaf)).toBe(false);
    expect(scopeMismatch({ ...base, schoolId: S2 }, leaf)).toBe(true);
    expect(
      scopeMismatch(
        { ...base, schoolId: S },
        { tenant_id: T, organization_id: null },
      ),
    ).toBe(true);
    expect(
      scopeMismatch(
        { tenantId: T },
        { tenant_id: null, organization_id: null },
      ),
    ).toBe(true);
  });

  it('admits a leaf authority envelope only for the row school', () => {
    const envelope = (organizationId: string) => ({
      principalId: U,
      generationStamp: 'g',
      scope: { kind: 'leaf', tenantId: T, organizationId },
    });
    const bulk = (organizationId: string) =>
      row({
        name: 'generate-bulk-reports',
        organization_id: S,
        payload: {
          classId: U,
          termId: U,
          tenantId: T,
          userId: U,
          _authority: envelope(organizationId),
        },
      });
    expect(admitJobPayload(bulk(S)).ok).toBe(true);
    expect(admitJobPayload(bulk(S2))).toEqual({
      ok: false,
      reason: 'JOB.PAYLOAD.SCOPE_MISMATCH',
    });
  });

  it('refuses malformed nested shapes', () => {
    const sms = (governance: unknown) =>
      admitJobPayload(
        row({
          queue: 'sms',
          name: 'send-sms',
          payload: {
            to: '+254700000001',
            message: 'm',
            tenantId: T,
            governance,
          },
        }),
      );
    expect(sms({ actorKind: 'route' })).toEqual({
      ok: false,
      reason: 'JOB.PAYLOAD.INVALID',
    });
    const bulk = (recipients: unknown) =>
      admitJobPayload(
        row({
          queue: 'sms',
          name: 'send-bulk-sms',
          payload: { recipients, tenantId: T },
        }),
      );
    expect(bulk([]).ok).toBe(false);
    expect(bulk([{ phone: '+254700000001', message: 'm', extra: 1 }]).ok).toBe(
      false,
    );
    const imp = (entityType: string) =>
      admitJobPayload(
        row({
          queue: 'import',
          name: 'process-import',
          payload: {
            fileUrl: 'https://x.test/a.csv',
            entityType,
            tenantId: T,
            userId: U,
          },
        }),
      );
    expect(imp('students').ok).toBe(true);
    expect(imp('payroll').ok).toBe(false);
  });

  it('refuses an owed revoke carrying a school', () => {
    expect(
      admitJobPayload({
        queue: 'provider-session-revoke',
        name: 'provider-session-revoke',
        payload: { authUserId: U, cutoffMs: 1 },
        tenant_id: null,
        organization_id: S,
      }),
    ).toEqual({ ok: false, reason: 'JOB.PAYLOAD.SCOPE_MISMATCH' });
  });
});
