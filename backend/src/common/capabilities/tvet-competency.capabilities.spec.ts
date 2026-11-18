import {
  TVET_COMPETENCY_OPERATIONS,
  assertTvetCompetencyCapability,
  tvetCompetencyGranted,
} from './tvet-competency.capabilities';

describe('feature 91 capabilities are deny-by-default (OWNER-GRANT-001 undecided)', () => {
  it('no role label grants any competency operation', () => {
    for (const op of TVET_COMPETENCY_OPERATIONS) {
      expect(
        tvetCompetencyGranted(op, [
          'admin',
          'principal',
          'super_admin',
          'instructor',
        ]),
      ).toBe(false);
    }
    expect(() =>
      assertTvetCompetencyCapability('tvet.competency.award.decide', ['admin']),
    ).toThrow();
  });
  it('an explicit grant map is honoured exactly', () => {
    const grants = { registrar: ['tvet.competency.progress.read'] as const };
    expect(
      tvetCompetencyGranted(
        'tvet.competency.progress.read',
        ['registrar'],
        grants,
      ),
    ).toBe(true);
    expect(
      tvetCompetencyGranted(
        'tvet.competency.award.decide',
        ['registrar'],
        grants,
      ),
    ).toBe(false);
  });
});
