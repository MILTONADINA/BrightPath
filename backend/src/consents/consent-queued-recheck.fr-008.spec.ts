/**
 * FR-008 (BP-BLUEPRINT-0434-CONSENT-001): queued processing re-checks the
 * grant at the declared boundary. A changed purpose, changed authority or
 * withdrawal admits only the original valid scope and stops withdrawn
 * processing; independently authorised lawful exceptions stay explicit.
 */
import {
  ConsentLawfulExceptionVerifier,
  ConsentQueuedRecheckService,
  QueuedConsentItem,
  UnregisteredLawfulExceptionVerifier,
} from './consent-queued-recheck.service';

const scope = { tenantId: 'tenant-a', organizationId: 'school-1' };
const now = new Date('2026-11-12T10:00:00Z');

const baseRow = {
  id: 'g1',
  tenant_id: 'tenant-a',
  organization_id: 'school-1',
  subject_kind: 'STUDENT',
  subject_ref: 'student-1',
  grantor_ref: 'guardian-user',
  authority: 'REPRESENTATIVE',
  age_basis: 'MINOR',
  purpose: 'report_sharing',
  fields: ['grades', 'attendance'],
  audience: 'guardian',
  notice_version: 'notice-2',
  granted_at: new Date('2026-11-01T00:00:00Z'),
  withdrawn_at: null as Date | null,
  superseded_by: null as string | null,
  version: 1,
};

const item: QueuedConsentItem = {
  subjectKind: 'STUDENT',
  subjectRef: 'student-1',
  purpose: 'report_sharing',
  fields: ['grades'],
  audience: 'guardian',
  noticeVersionAtEnqueue: 'notice-2',
  grantorRefAtEnqueue: 'guardian-user',
  lawfulExceptionRef: null,
};

function makeService(
  row: typeof baseRow | null,
  verifier: ConsentLawfulExceptionVerifier = new UnregisteredLawfulExceptionVerifier(),
) {
  const db: any = {
    consent_scope_grants: { findFirst: jest.fn().mockResolvedValue(row) },
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue({ id: 'link' }),
    },
  };
  return { db, service: new ConsentQueuedRecheckService(db, verifier) };
}

describe('FR-008 queued processing re-check at the declared boundary', () => {
  it('FR-008 runs on CONSENT when the original grant is unchanged', async () => {
    const { db, service } = makeService(baseRow);
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: true,
      basis: 'CONSENT',
    });
    expect(db.consent_scope_grants.findFirst.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 'tenant-a',
        organization_id: 'school-1',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
        purpose: 'report_sharing',
        audience: 'guardian',
      },
      orderBy: [{ granted_at: 'desc' }, { id: 'desc' }],
    });
  });

  it('FR-008 stops withdrawn processing', async () => {
    const { service } = makeService({
      ...baseRow,
      withdrawn_at: new Date('2026-11-10T00:00:00Z'),
    });
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: false,
      code: 'CONSENT.GRANT.WITHDRAWN',
    });
  });

  it('FR-008 stops when the authority changed after enqueue', async () => {
    const { service } = makeService({
      ...baseRow,
      grantor_ref: 'other-guardian',
    });
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: false,
      code: 'CONSENT.QUEUE.SCOPE_CHANGED',
    });
  });

  it('FR-008 stops when the representative relationship lapsed', async () => {
    const { db, service } = makeService(baseRow);
    db.student_guardians.findFirst.mockResolvedValue(null);
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: false,
      code: 'CONSENT.AUTHORITY.INVALID',
    });
  });

  it('FR-008 admits only the notice captured at enqueue', async () => {
    const { service } = makeService({ ...baseRow, notice_version: 'notice-3' });
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: false,
      code: 'CONSENT.NOTICE.STALE',
    });
  });

  it('FR-008 stops a changed purpose: no grant for the queued purpose remains', async () => {
    const { service } = makeService(null);
    await expect(service.recheck(scope, item, now)).resolves.toEqual({
      run: false,
      code: 'CONSENT.GRANT.ABSENT',
    });
  });

  it('FR-008 never infers a lawful exception from the queue item', async () => {
    const { service } = makeService({
      ...baseRow,
      withdrawn_at: new Date('2026-11-10T00:00:00Z'),
    });
    await expect(
      service.recheck(
        scope,
        { ...item, lawfulExceptionRef: 'legal-hold-7' },
        now,
      ),
    ).resolves.toEqual({ run: false, code: 'CONSENT.GRANT.WITHDRAWN' });
  });

  it('FR-008 keeps an independently authorised lawful exception explicit', async () => {
    const verifier: ConsentLawfulExceptionVerifier = {
      verify: jest.fn().mockResolvedValue({
        ref: 'legal-hold-7',
        purpose: 'report_sharing',
        authorisedBy: 'controller-instruction-12',
      }),
    };
    const { service } = makeService(
      { ...baseRow, withdrawn_at: new Date('2026-11-10T00:00:00Z') },
      verifier,
    );
    await expect(
      service.recheck(
        scope,
        { ...item, lawfulExceptionRef: 'legal-hold-7' },
        now,
      ),
    ).resolves.toEqual({
      run: true,
      basis: 'LAWFUL_EXCEPTION',
      exceptionRef: 'legal-hold-7',
    });
    expect(verifier.verify).toHaveBeenCalledWith(
      scope,
      'legal-hold-7',
      'report_sharing',
    );
  });

  it('FR-008 fails closed when the ledger read fails', async () => {
    const { db, service } = makeService(baseRow);
    db.consent_scope_grants.findFirst.mockRejectedValue(new Error('db down'));
    await expect(service.recheck(scope, item, now)).rejects.toThrow('db down');
    await expect(service.admitted(scope, item, now)).rejects.toThrow();
  });
});
