import { ErrorCode } from '../common/errors/error-codes';
import { consentValid } from '../privacy-rights/consent-scope.helper';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import {
  assertCandidateValid,
  assertFieldsInPurpose,
  grantAlreadyWithdrawn,
  grantView,
  lockGrantKey,
  sameGrantRequest,
  staleGrantVersion,
} from './consent-scope-grant.helper';

jest.mock('../privacy-rights/consent-scope.helper', () => ({
  consentValid: jest.fn(),
}));

const valid = consentValid as jest.Mock;
const actor: PrivacyActor = {
  tenantId: 't1',
  userId: 'u1',
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};
const dto = {
  fields: ['name'],
  subject_ref: 's1',
  subject_kind: 'STUDENT',
  authority: 'REPRESENTATIVE',
  purpose: 'learning',
  audience: 'school',
  notice_version: 'n1',
} as never;

describe('consent scope grant helpers', () => {
  it('refuses a field outside the registered purpose', () => {
    expect(() =>
      assertFieldsInPurpose(dto, {
        fields: ['name'],
        noticeVersion: 'n1',
      } as never),
    ).not.toThrow();
    expect(() =>
      assertFieldsInPurpose(dto, {
        fields: ['other'],
        noticeVersion: 'n1',
      } as never),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.CONSENT_GRANT_REFUSED }),
    );
  });

  it('refuses an unresolved age basis and an invalid candidate', () => {
    expect(() =>
      assertCandidateValid(
        actor,
        dto,
        { noticeVersion: 'n1' } as never,
        { basis: 'MINOR', policyVersion: '' } as never,
        true,
        new Date('2026-01-01'),
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.CONSENT_GRANT_REFUSED }),
    );

    valid.mockReturnValueOnce({
      valid: false,
      code: 'CONSENT.AUTHORITY.INVALID',
    });
    expect(() =>
      assertCandidateValid(
        actor,
        dto,
        { noticeVersion: 'n1' } as never,
        { basis: 'UNKNOWN', policyVersion: null } as never,
        false,
        new Date('2026-01-01'),
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.CONSENT_GRANT_REFUSED }),
    );

    valid.mockReturnValueOnce({ valid: true });
    expect(() =>
      assertCandidateValid(
        actor,
        dto,
        { noticeVersion: 'n1' } as never,
        { basis: 'ADULT', policyVersion: 'p1' } as never,
        true,
        new Date('2026-01-01'),
      ),
    ).not.toThrow();
  });

  it('locks one subject-purpose-audience key', async () => {
    const execute = jest.fn();
    await lockGrantKey(
      { $executeRaw: execute } as never,
      't1',
      'STUDENT',
      's1',
      'learning',
      'school',
    );
    expect(execute).toHaveBeenCalled();
  });

  it('matches a replay only when every grant field agrees', () => {
    const prior = {
      grantor_ref: 'u1',
      subject_kind: 'STUDENT',
      subject_ref: 's1',
      authority: 'REPRESENTATIVE',
      purpose: 'learning',
      audience: 'school',
      notice_version: 'n1',
      fields: ['name'],
    } as never;
    expect(sameGrantRequest(prior, actor, dto)).toBe(true);
    expect(
      sameGrantRequest(prior, actor, { ...dto, fields: ['name', 'dob'] }),
    ).toBe(false);
    expect(sameGrantRequest({ ...prior, audience: 'other' }, actor, dto)).toBe(
      false,
    );
  });

  it('builds stale, withdrawn, and view projections', () => {
    expect(staleGrantVersion().code).toBe(
      ErrorCode.CONSENT_GRANT_VERSION_STALE,
    );
    expect(grantAlreadyWithdrawn().code).toBe(
      ErrorCode.CONSENT_GRANT_ALREADY_WITHDRAWN,
    );
    const row = {
      id: 'g1',
      organization_id: 'org-1',
      subject_kind: 'STUDENT',
      subject_ref: 's1',
      authority: 'REPRESENTATIVE',
      age_basis: 'MINOR',
      purpose: 'learning',
      fields: ['name'],
      audience: 'school',
      notice_version: 'n1',
      granted_at: new Date('2026-01-01'),
      withdrawn_at: null,
      superseded_by: null,
      version: 1,
      grantor_ref: 'hidden',
    } as never;
    const view = grantView(row);
    expect(view).toMatchObject({ id: 'g1', fields: ['name'] });
    expect(view).not.toHaveProperty('grantor_ref');
    row.fields.push('extra');
    expect(view.fields).toEqual(['name']);
  });
});
