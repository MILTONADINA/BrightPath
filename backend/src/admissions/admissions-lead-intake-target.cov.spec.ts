import {
  ADMISSIONS_LEAD_INTAKE_TARGET,
  NoAdmissionsLeadIntakeTarget,
} from './admissions-lead-intake-target';

describe('admissions lead intake target', () => {
  it('refuses every public purpose until a mapping is approved', async () => {
    expect(typeof ADMISSIONS_LEAD_INTAKE_TARGET).toBe('symbol');
    const target = new NoAdmissionsLeadIntakeTarget();
    await expect(target.resolve('enrol')).resolves.toBeNull();
  });
});
