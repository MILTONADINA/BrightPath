import { ErrorCode } from '../common/errors/error-codes';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import {
  consentGrantNotFound,
  consentGrantRefused,
  mayWithdraw,
  representativeRelationshipCurrent,
  subjectOrganization,
  verifyClaimedAuthority,
} from './consent-authority.helper';

const school: PrivacyActor = {
  tenantId: 't1',
  userId: 'u1',
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};

function code(err: unknown): string {
  return (err as { code: string }).code;
}

describe('consent authority', () => {
  it('builds the non-disclosing refusals', () => {
    expect(code(consentGrantNotFound())).toBe(
      ErrorCode.CONSENT_GRANT_NOT_FOUND,
    );
    expect(
      consentGrantRefused('CONSENT.AUTHORITY.INVALID').getResponse(),
    ).toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
      details: { code: 'CONSENT.AUTHORITY.INVALID' },
    });
  });

  it('treats a guardian link as current only when the query finds one', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'g1' })
      .mockResolvedValueOnce(null);
    const db = { student_guardians: { findFirst } } as never;
    expect(await representativeRelationshipCurrent(db, 't1', 'u1', 's1')).toBe(
      true,
    );
    expect(await representativeRelationshipCurrent(db, 't1', 'u1', 's1')).toBe(
      false,
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', student_id: 's1' }),
      }),
    );
  });

  it('files a student grant under the student school', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ organization_id: 'org-1' })
      .mockResolvedValueOnce({ organization_id: 'org-1' });
    const db = { students: { findFirst } } as never;
    await expect(
      subjectOrganization(db, school, 'STUDENT', 's1', undefined),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_NOT_FOUND,
    });
    expect(
      await subjectOrganization(db, school, 'STUDENT', 's1', undefined),
    ).toBe('org-1');
    await expect(
      subjectOrganization(db, school, 'STUDENT', 's1', 'org-2'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_NOT_FOUND,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 's1',
          tenant_id: 't1',
          deleted_at: null,
        }),
      }),
    );
  });

  it('files a user grant under a named or sole school', async () => {
    const db = {} as never;
    expect(await subjectOrganization(db, school, 'USER', 'u9', 'org-1')).toBe(
      'org-1',
    );
    await expect(
      subjectOrganization(db, school, 'USER', 'u9', 'org-2'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_NOT_FOUND,
    });
    expect(await subjectOrganization(db, school, 'USER', 'u9', undefined)).toBe(
      'org-1',
    );
    const wide: PrivacyActor = {
      ...school,
      scope: { tenantWide: true, organizationIds: [] },
    };
    await expect(
      subjectOrganization(db, wide, 'USER', 'u9', undefined),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_NOT_FOUND,
    });
    const multi: PrivacyActor = {
      ...school,
      scope: { tenantWide: false, organizationIds: ['org-1', 'org-2'] },
    };
    await expect(
      subjectOrganization(db, multi, 'USER', 'u9', undefined),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_NOT_FOUND,
    });
  });

  it('verifies subject and representative authority', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'g1' });
    const db = { student_guardians: { findFirst } } as never;
    await expect(
      verifyClaimedAuthority(db, school, 'SUBJECT', 'USER', 'other'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
    });
    await expect(
      verifyClaimedAuthority(db, school, 'SUBJECT', 'USER', 'u1'),
    ).resolves.toEqual({
      relationshipCurrent: false,
    });
    await expect(
      verifyClaimedAuthority(db, school, 'REPRESENTATIVE', 'USER', 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
    });
    await expect(
      verifyClaimedAuthority(db, school, 'REPRESENTATIVE', 'STUDENT', 'u1'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
    });
    await expect(
      verifyClaimedAuthority(db, school, 'REPRESENTATIVE', 'STUDENT', 's1'),
    ).rejects.toMatchObject({
      code: ErrorCode.CONSENT_GRANT_REFUSED,
    });
    await expect(
      verifyClaimedAuthority(db, school, 'REPRESENTATIVE', 'STUDENT', 's1'),
    ).resolves.toEqual({
      relationshipCurrent: true,
    });
  });

  it('allows withdrawal by grantor, user subject, or current guardian', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'g1' })
      .mockResolvedValueOnce(null);
    const db = { student_guardians: { findFirst } } as never;
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'u1',
        subject_kind: 'STUDENT',
        subject_ref: 's1',
      }),
    ).toBe(true);
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'g',
        subject_kind: 'USER',
        subject_ref: 'u1',
      }),
    ).toBe(true);
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'g',
        subject_kind: 'USER',
        subject_ref: 'other',
      }),
    ).toBe(false);
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'g',
        subject_kind: 'ORG',
        subject_ref: 's1',
      }),
    ).toBe(false);
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'g',
        subject_kind: 'STUDENT',
        subject_ref: 's1',
      }),
    ).toBe(true);
    expect(
      await mayWithdraw(db, school, {
        grantor_ref: 'g',
        subject_kind: 'STUDENT',
        subject_ref: 's1',
      }),
    ).toBe(false);
  });
});
