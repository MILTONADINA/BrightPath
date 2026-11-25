/**
 * P-02 / G-04 (matrix rows P-02 and G-04, rules R3/R4/R7/R17): a guardian
 * relationship is learner- and purpose-specific. Every parent-portal
 * capability flag is derived from the live purposes — `guardian` projects
 * attendance and the learner summary, `payer` projects fees and payments, and
 * grades are denied to every guardian in the first profile (feature-01
 * FR-014). The portal used to hard-code all four flags to `true`
 * (`apps/portal/src/lib/api/guardians/parent-links.ts`), which told the screen
 * a payer could read attendance and a guardian could see grades.
 */
import { describe, it, expect, vi } from 'vitest';

const client = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: client }));

import { learnerCapabilities, purposeLabel, heldPurposes } from '@/lib/relationships/learner-purposes';
import { fetchStudentParentLinks, parentLinkCapabilityFlags } from '@/lib/api/guardians/parent-links';

const DENIED = { canViewAttendance: false, canViewFees: false, canMakePayments: false, canViewGrades: false };

describe('learnerCapabilities: capabilities follow purposes (P-02, G-04)', () => {
  it('P-02: payer alone settles fees and payments, and reads no attendance', () => {
    expect(learnerCapabilities(['payer'])).toEqual({
      ...DENIED,
      canViewFees: true,
      canMakePayments: true,
    });
  });

  it('G-04: guardian alone projects attendance, and no fees', () => {
    expect(learnerCapabilities(['guardian'])).toEqual({ ...DENIED, canViewAttendance: true });
  });

  it('P-02: guardian and payer together hold both projections', () => {
    expect(learnerCapabilities(['guardian', 'payer'])).toEqual({
      canViewAttendance: true,
      canViewFees: true,
      canMakePayments: true,
      canViewGrades: false,
    });
  });

  it('R17: no purpose set ever grants grades in the first profile', () => {
    for (const purposes of [
      ['guardian'],
      ['payer'],
      ['guardian', 'payer', 'sponsor', 'pickup', 'emergency_contact', 'communication'],
    ]) {
      expect(learnerCapabilities(purposes).canViewGrades).toBe(false);
    }
  });

  it('R2/R13: an absent, empty or unknown purpose grants nothing (never default-true)', () => {
    expect(learnerCapabilities(undefined)).toEqual(DENIED);
    expect(learnerCapabilities(null)).toEqual(DENIED);
    expect(learnerCapabilities([])).toEqual(DENIED);
    expect(learnerCapabilities(['sponsor', 'pickup', 'emergency_contact', 'legacy_flag'])).toEqual(DENIED);
  });

  it('R3: a purpose not held by this learner never leaks the other projection', () => {
    expect(learnerCapabilities(['guardian']).canViewFees).toBe(false);
    expect(learnerCapabilities(['payer']).canViewAttendance).toBe(false);
  });

  it('labels a known purpose and shows an unknown one verbatim', () => {
    expect(purposeLabel('emergency_contact')).toBe('Emergency contact');
    expect(purposeLabel('new_purpose')).toBe('new_purpose');
    expect(heldPurposes(['payer', 'payer', 'guardian'])).toEqual(['payer', 'guardian']);
  });
});

function guardianRow(purposes?: string[]) {
  return {
    id: 'g1',
    tenant_id: 't1',
    user_id: 'u1',
    first_name: 'Ada',
    last_name: 'Guardian',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    student_guardians: [
      { id: 'l1', relationship: 'mother', is_primary_contact: true, ...(purposes ? { purposes } : {}) },
    ],
  };
}

describe('parent-link flags come from the relationship purposes (P-02)', () => {
  it('P-02: a guardian purpose shows attendance only, not grades', () => {
    expect(parentLinkCapabilityFlags(['guardian'])).toEqual({
      can_view_grades: false,
      can_view_attendance: true,
      can_view_fees: false,
      can_make_payments: false,
    });
  });

  it('P-02: a payer purpose shows fees and payments, not attendance', () => {
    expect(parentLinkCapabilityFlags(['payer'])).toEqual({
      can_view_grades: false,
      can_view_attendance: false,
      can_view_fees: true,
      can_make_payments: true,
    });
  });

  it('P-02: a row without purposes grants nothing — the flags are never defaulted to true', async () => {
    client.get.mockResolvedValue({ data: [guardianRow()] });

    const [link] = await fetchStudentParentLinks('s1', 't1');

    expect(link).toMatchObject({
      can_view_grades: false,
      can_view_attendance: false,
      can_view_fees: false,
      can_make_payments: false,
    });
  });

  it('P-02: the same legacy row with live purposes carries exactly their projections', async () => {
    client.get.mockResolvedValue({ data: [guardianRow(['payer'])] });

    const [link] = await fetchStudentParentLinks('s1', 't1');

    expect(link).toMatchObject({
      can_view_grades: false,
      can_view_attendance: false,
      can_view_fees: true,
      can_make_payments: true,
    });
  });
});
