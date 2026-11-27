import {
  physicalStateOf,
  PHYSICAL_STATE,
} from './boarding-physical-state.helper';

describe('physical state projection (FR-013, INV-TRUTH-015)', () => {
  it('FR-013 an unrecorded learner is NOT_RECORDED, never present, absent or at home', () => {
    expect(physicalStateOf(null)).toBe(PHYSICAL_STATE.NOT_RECORDED);
    expect(physicalStateOf(undefined)).toBe(PHYSICAL_STATE.NOT_RECORDED);
  });

  it('FR-013 only a recorded observation sets presence or absence', () => {
    expect(physicalStateOf({ state: PHYSICAL_STATE.PRESENT })).toBe('PRESENT');
    expect(physicalStateOf({ state: PHYSICAL_STATE.ABSENT })).toBe('ABSENT');
  });
});
