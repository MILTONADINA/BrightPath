import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TertiaryDraftRuleDto } from './tertiary-policy-rule.dto';

const refused = async (rule: unknown) => {
  const dto = plainToInstance(TertiaryDraftRuleDto, { rule });
  return (await validate(dto)).some((error) => error.property === 'rule');
};

describe('the drafted rule values', () => {
  it.each([
    { requires_attendance: true, attended_statuses: ['present'] },
    { audiences: ['LEARNER'], authenticated_channels: [], locales: ['en'] },
    { minimum_evidence_items: 1, max_validity_days: 30 },
    { purpose: 'support', minimum_cohort: 5, interpretation: 'Attendance' },
  ])('accepts named values %j', async (rule) => {
    await expect(refused(rule)).resolves.toBe(false);
  });

  it.each([
    ['a name no parser reads', { g36: [] }],
    ['a nested object', { purpose: { nested: true } }],
    ['a list of objects', { locales: [{ nested: true }] }],
    ['a null value', { purpose: null }],
    ['a list', ['present']],
    ['a string', 'rule'],
  ])('refuses %s', async (_name, rule) => {
    await expect(refused(rule)).resolves.toBe(true);
  });
});
