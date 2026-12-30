/**
 * FR-012 (INV-SEC-005, INV-TRUTH-015): unknown clinical state is shown as
 * unknown, never as "no allergy", "none" or "not treated"; errors shown to the
 * user carry only a stable code as a support reference.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));

import {
  FORBIDDEN_DEFAULT_PHRASES,
  NOT_RECORDED,
  NOT_RECORDED_EXPLAINED,
  UNKNOWN,
  administrationHistoryStatus,
  clinicalList,
  clinicalMeasure,
  clinicalStatusLabel,
  clinicalSupportReference,
  clinicalText,
  clinicalYesNo,
  isClinicallyUnrecorded,
} from '@/lib/clinical/clinical-unknown-state';
import { toClinicalError } from '@/lib/clinical/clinical-errors';
import { encounterFields } from '@/pages/clinical/encounters/ClinicalEncounterDetail.helpers';
import type { ClinicalEncounter } from '@/lib/clinical/clinical-types';

const MISSING: unknown[] = [null, undefined, '', '   '];

function containsForbiddenDefault(text: string): boolean {
  const lower = text.toLowerCase();
  return FORBIDDEN_DEFAULT_PHRASES.some((phrase) =>
    new RegExp(`(^|[^a-z])${phrase.replace(/[/]/g, '\\/')}([^a-z]|$)`).test(lower),
  );
}

describe('FR-012 unknown clinical state', () => {
  it('treats null, undefined and blank as unrecorded', () => {
    for (const value of MISSING) expect(isClinicallyUnrecorded(value)).toBe(true);
    expect(isClinicallyUnrecorded([])).toBe(true);
    expect(isClinicallyUnrecorded(Number.NaN)).toBe(true);
    expect(isClinicallyUnrecorded('Penicillin')).toBe(false);
    expect(isClinicallyUnrecorded(0)).toBe(false);
  });

  it('renders a missing text, measure or list as "Not recorded", never a reassuring default', () => {
    for (const value of MISSING) {
      const text = clinicalText(value as string | null | undefined);
      expect(text).toBe(NOT_RECORDED);
      expect(containsForbiddenDefault(text)).toBe(false);
      expect(clinicalMeasure(value as string | null | undefined, 'kg')).toBe(NOT_RECORDED);
    }
    expect(clinicalList(null)).toBe(NOT_RECORDED);
    expect(clinicalList([])).toBe(NOT_RECORDED);
    expect(clinicalList([null, ' '])).toBe(NOT_RECORDED);
    expect(clinicalList(['Peanut', 'Latex'])).toBe('Peanut, Latex');
  });

  it('renders a missing yes/no fact as "Unknown", never as "No"', () => {
    expect(clinicalYesNo(null, { yes: 'Allergy confirmed', no: 'No allergy' })).toBe(UNKNOWN);
    expect(clinicalYesNo(undefined, { yes: 'Yes', no: 'No' })).toBe(UNKNOWN);
    expect(clinicalYesNo(false, { yes: 'Yes', no: 'No' })).toBe('No');
  });

  it('keeps recorded clinician text as written and only replaces a missing value', () => {
    expect(clinicalText('  Mild headache ')).toBe('Mild headache');
    expect(clinicalMeasure(37.2, '°C')).toBe('37.2 °C');
    expect(clinicalMeasure(0, 'kg')).toBe('0 kg');
  });

  it('says a missing administration record is not proof that no treatment was given', () => {
    for (const count of [null, undefined, 0, Number.NaN]) {
      const text = administrationHistoryStatus(count as number | null | undefined);
      expect(text).toBe(NOT_RECORDED_EXPLAINED);
      expect(text.toLowerCase()).not.toMatch(/^(none|not given|not treated)/);
    }
    expect(administrationHistoryStatus(1)).toBe('1 administration recorded');
    expect(administrationHistoryStatus(3)).toBe('3 administrations recorded');
  });

  it('labels an unknown or unlisted status as "Unknown"', () => {
    const labels = { discharged: 'Discharged' };
    expect(clinicalStatusLabel(null, labels)).toBe(UNKNOWN);
    expect(clinicalStatusLabel('mystery', labels)).toBe(UNKNOWN);
    expect(clinicalStatusLabel('discharged', labels)).toBe('Discharged');
    expect(clinicalStatusLabel('toString', labels)).toBe(UNKNOWN);
  });

  it('renders every field of an encounter with no clinical content as Not recorded / Unknown', () => {
    const empty: ClinicalEncounter = { id: 'e1', student_id: 's1', version_no: 1 };
    const fields = encounterFields(empty);
    for (const [, value] of fields) {
      expect([NOT_RECORDED, UNKNOWN]).toContain(value);
      expect(containsForbiddenDefault(value)).toBe(false);
    }
    render(
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>,
    );
    expect(screen.queryByText(/no allergy/i)).toBeNull();
    expect(screen.queryByText(/^none$/i)).toBeNull();
    expect(screen.queryByText(/not treated/i)).toBeNull();
    expect(screen.getAllByText(NOT_RECORDED).length).toBeGreaterThan(0);
  });

  it('builds a support reference from the stable code only', () => {
    expect(clinicalSupportReference('CLINICAL.CHECK.MISSING')).toBe(
      'Support reference: CLINICAL.CHECK.MISSING',
    );
    expect(clinicalSupportReference('learner Jane Doe has asthma')).toBe(
      'Support reference: UNKNOWN',
    );
    expect(clinicalSupportReference(undefined)).toBe('Support reference: UNKNOWN');
  });

  it('never surfaces the server message (which could carry content) as user copy', () => {
    const error = toClinicalError({
      response: {
        status: 422,
        data: {
          success: false,
          error: { code: 'CLINICAL.WRONG_LEARNER', message: 'Learner Jane Doe diagnosis asthma' },
        },
      },
    });
    expect(error.kind).toBe('wrong_learner');
    expect(error.message).not.toMatch(/jane|asthma|diagnosis/i);
  });
});
