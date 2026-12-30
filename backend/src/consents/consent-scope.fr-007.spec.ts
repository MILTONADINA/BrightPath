/**
 * FR-007 (BP-BLUEPRINT-0434-CONSENT-001): a consent-dependent operation
 * requires a valid, specific, informed, versioned grant for its purpose,
 * field and audience and the correct age or representative authority.
 */
import { ErrorCode } from '../common/errors/error-codes';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import {
  ConsentAgeBasisResolver,
  UnapprovedJurisdictionAgeBasisResolver,
} from './consent-age-basis';
import type { ConsentPurposeEntry } from './consent-purpose-registry';
import { ConsentScopeService } from './consent-scope.service';

const REGISTRY: ConsentPurposeEntry[] = [
  {
    operation: 'reports.share_with_guardian',
    purpose: 'report_sharing',
    fields: ['grades', 'attendance'],
    audience: 'guardian',
    noticeVersion: 'notice-2',
  },
];

const actor: PrivacyActor = {
  tenantId: 'tenant-a',
  userId: 'guardian-user',
  scope: { tenantWide: false, organizationIds: ['school-1'] },
};

function makeDb() {
  const db: any = {
    consent_scope_grants: {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn((args: { data: Record<string, unknown> }) =>
        Promise.resolve({
          ...args.data,
          withdrawn_at: null,
          superseded_by: null,
          version: 1,
        }),
      ),
    },
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue({ id: 'link' }),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
    },
    audit_logs: { create: jest.fn() },
    $executeRaw: jest.fn(),
  };
  db.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(db));
  return db;
}

const resolver = (
  basis: 'ADULT' | 'MINOR' | 'UNKNOWN',
): ConsentAgeBasisResolver => ({
  resolve: () =>
    Promise.resolve({
      basis,
      policyVersion: basis === 'UNKNOWN' ? null : 'lb08-test',
    }),
});

const representativeGrant = {
  intent_id: 'intent-1',
  subject_kind: 'STUDENT' as const,
  subject_ref: 'student-1',
  authority: 'REPRESENTATIVE' as const,
  purpose: 'report_sharing',
  fields: ['grades'],
  audience: 'guardian',
  notice_version: 'notice-2',
};

describe('FR-007 scoped consent grant and check', () => {
  it('FR-007 answers RELEASE.OPERATION.DISABLED for an unregistered purpose before any read', async () => {
    const db = makeDb();
    const service = new ConsentScopeService(db, [], resolver('MINOR'));
    await expect(
      service.grant(actor, representativeGrant),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    await expect(
      service.check(actor, {
        operation: 'reports.share_with_guardian',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.consent_scope_grants.findFirst).not.toHaveBeenCalled();
  });

  it('FR-007 refuses UNKNOWN age even with a current representative (default resolver)', async () => {
    const db = makeDb();
    const service = new ConsentScopeService(
      db,
      REGISTRY,
      new UnapprovedJurisdictionAgeBasisResolver(),
    );
    await expect(
      service.grant(actor, representativeGrant),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
      details: { code: 'CONSENT.AGE_BASIS.UNKNOWN' },
    });
    expect(db.consent_scope_grants.create).not.toHaveBeenCalled();
  });

  it('FR-007 refuses a minor granting for themselves without a representative', async () => {
    const db = makeDb();
    const minorSelf: PrivacyActor = { ...actor, userId: 'minor-user' };
    const service = new ConsentScopeService(db, REGISTRY, resolver('MINOR'));
    await expect(
      service.grant(minorSelf, {
        ...representativeGrant,
        subject_kind: 'USER',
        subject_ref: 'minor-user',
        authority: 'SUBJECT',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
      details: { code: 'CONSENT.AUTHORITY.INVALID' },
    });
    expect(db.consent_scope_grants.create).not.toHaveBeenCalled();
  });

  it('FR-007 refuses an unrelated guardian claiming representative authority', async () => {
    const db = makeDb();
    db.student_guardians.findFirst.mockResolvedValue(null);
    const service = new ConsentScopeService(db, REGISTRY, resolver('MINOR'));
    await expect(
      service.grant(actor, representativeGrant),
    ).rejects.toMatchObject({
      details: { code: 'CONSENT.AUTHORITY.INVALID' },
    });
    expect(db.student_guardians.findFirst.mock.calls[0][0].where).toMatchObject(
      {
        tenant_id: 'tenant-a',
        student_id: 'student-1',
        guardians: { tenant_id: 'tenant-a', user_id: 'guardian-user' },
      },
    );
  });

  it('FR-007 refuses fields outside the registered purpose and a stale notice', async () => {
    const service = new ConsentScopeService(
      makeDb(),
      REGISTRY,
      resolver('MINOR'),
    );
    await expect(
      service.grant(actor, {
        ...representativeGrant,
        fields: ['grades', 'health'],
      }),
    ).rejects.toMatchObject({
      details: { code: 'CONSENT.FIELD.OUT_OF_SCOPE' },
    });
    await expect(
      service.grant(actor, {
        ...representativeGrant,
        notice_version: 'notice-1',
      }),
    ).rejects.toMatchObject({ details: { code: 'CONSENT.NOTICE.STALE' } });
  });

  it('FR-007 records a representative grant under tenant and school with an in-transaction audit row', async () => {
    const db = makeDb();
    const service = new ConsentScopeService(db, REGISTRY, resolver('MINOR'));
    const view = await service.grant(actor, representativeGrant);
    expect(view).toMatchObject({
      organization_id: 'school-1',
      authority: 'REPRESENTATIVE',
      age_basis: 'MINOR',
      purpose: 'report_sharing',
      fields: ['grades'],
      audience: 'guardian',
      notice_version: 'notice-2',
    });
    expect(db.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'student-1',
      tenant_id: 'tenant-a',
      organization_id: { in: ['school-1'] },
    });
    expect(
      db.consent_scope_grants.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tenant-a',
      organization_id: 'school-1',
      withdrawn_at: null,
    });
    expect(db.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'consent.granted',
          tenant_id: 'tenant-a',
        }),
      }),
    );
    expect(view).not.toHaveProperty('grantor_ref');
  });

  it('FR-007 check loads the grant with tenant and school predicates and applies consentValid', async () => {
    const db = makeDb();
    const now = new Date();
    db.consent_scope_grants.findFirst.mockResolvedValue({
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
      granted_at: new Date(now.getTime() - 1000),
      withdrawn_at: null,
      superseded_by: null,
      version: 1,
    });
    const service = new ConsentScopeService(db, REGISTRY, resolver('MINOR'));
    const dto = {
      operation: 'reports.share_with_guardian',
      subject_kind: 'STUDENT' as const,
      subject_ref: 'student-1',
    };
    await expect(service.check(actor, dto)).resolves.toEqual({
      valid: true,
      code: null,
    });
    expect(
      db.consent_scope_grants.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tenant-a',
      organization_id: { in: ['school-1'] },
      subject_kind: 'STUDENT',
      subject_ref: 'student-1',
      purpose: 'report_sharing',
      audience: 'guardian',
    });

    db.student_guardians.findFirst.mockResolvedValue(null);
    await expect(service.check(actor, dto)).resolves.toEqual({
      valid: false,
      code: 'CONSENT.AUTHORITY.INVALID',
    });
  });

  it('FR-007 check fails closed when the consent store is unavailable', async () => {
    const db = makeDb();
    db.consent_scope_grants.findFirst.mockRejectedValue(new Error('db down'));
    const service = new ConsentScopeService(db, REGISTRY, resolver('MINOR'));
    await expect(
      service.check(actor, {
        operation: 'reports.share_with_guardian',
        subject_kind: 'STUDENT',
        subject_ref: 'student-1',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.CONSENT_STORE_UNAVAILABLE });
  });
});
