import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createSchool: vi.fn(),
  invitePrincipal: vi.fn(),
}));

vi.mock('@/lib/api/owner/management', () => ({
  createSchool: (...args: unknown[]) => mocks.createSchool(...args),
}));
vi.mock('@/lib/api/owner/analytics-and-principals', () => ({
  invitePrincipal: (...args: unknown[]) => mocks.invitePrincipal(...args),
}));

import {
  GroupSchoolProvisioningError,
  groupSchoolIdempotencyKey,
  provisionGroupSchool,
  type GroupSchoolDraft,
} from '@/lib/api/group-onboarding';

const draft: GroupSchoolDraft = {
  name: 'Nairobi Academy',
  country_code: 'KE',
  region: 'Nairobi',
  level: 'secondary',
  principal_name: 'Jane Principal',
  principal_email: 'Jane@Example.Test',
};

describe('group onboarding API coordinator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createSchool.mockResolvedValue({ id: 'school-1' });
    mocks.invitePrincipal.mockResolvedValue({
      success: true,
      schoolId: 'school-1',
      principalId: 'principal-1',
      staffId: 'staff-1',
      invitationStatus: 'completed',
    });
  });

  it('derives the same non-PII create key across harmless formatting changes', async () => {
    const first = await groupSchoolIdempotencyKey('org-1', draft);
    const second = await groupSchoolIdempotencyKey('org-1', {
      ...draft,
      name: '  NAIROBI   ACADEMY ',
      principal_email: 'different-person@example.test',
    });
    expect(first).toBe(second);
    expect(first).toMatch(/^group-school-[0-9a-f]{64}$/);
    expect(first).not.toContain('Nairobi');
    expect(first).not.toContain('example');
  });

  it('creates the schools-table child and sends the invitation through Nest', async () => {
    await expect(provisionGroupSchool('org-1', draft)).resolves.toEqual({
      school_id: 'school-1',
      complete: true,
      invitation_pending: false,
      message: 'School created and principal invitation confirmed.',
    });
    expect(mocks.createSchool).toHaveBeenCalledWith(
      'org-1',
      {
        name: 'Nairobi Academy',
        address: 'Nairobi',
        city: 'Nairobi',
        country: 'KE',
        level: 'secondary',
        school_type: 'secondary',
        email: '',
        phone: '',
      },
      expect.stringMatching(/^group-school-/),
    );
    expect(mocks.invitePrincipal).toHaveBeenCalledWith(
      'school-1',
      'jane@example.test',
      'Jane Principal',
    );
  });

  it('reuses a retained school ID when retrying only its invitation', async () => {
    await provisionGroupSchool('org-1', { ...draft, school_id: 'school-1' });
    expect(mocks.createSchool).not.toHaveBeenCalled();
    expect(mocks.invitePrincipal).toHaveBeenCalledWith(
      'school-1',
      'jane@example.test',
      'Jane Principal',
    );
  });

  it('preserves the created school identity when invitation delivery fails', async () => {
    mocks.invitePrincipal.mockRejectedValueOnce(new Error('mail unavailable'));
    const error = await provisionGroupSchool('org-1', draft).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(GroupSchoolProvisioningError);
    expect(error).toEqual(expect.objectContaining({ schoolId: 'school-1' }));
    expect((error as Error).message).toContain('School created');
  });

  it('does not claim an ambiguous invitation was delivered', async () => {
    mocks.invitePrincipal.mockResolvedValueOnce({
      success: false,
      schoolId: 'school-1',
      principalId: 'principal-1',
      staffId: 'staff-1',
      invitationStatus: 'pending_reconciliation',
      reconciliationId: 'reconcile-1',
    });
    await expect(provisionGroupSchool('org-1', draft)).resolves.toEqual(
      expect.objectContaining({
        school_id: 'school-1',
        complete: false,
        invitation_pending: true,
      }),
    );
  });
});
