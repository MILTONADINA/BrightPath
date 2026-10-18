import { validate } from 'class-validator';
import { ToggleFeeReminderRuleDto } from './fee-reminder-rule.dto';

describe('ToggleFeeReminderRuleDto', () => {
  const errorsFor = (enabled?: unknown) => {
    const dto = Object.assign(new ToggleFeeReminderRuleDto(), { enabled });
    return validate(dto);
  };

  it.each([undefined, 'false', 0, null])(
    'rejects a missing or non-boolean enabled value: %p',
    async (enabled) => {
      await expect(errorsFor(enabled)).resolves.not.toHaveLength(0);
    },
  );

  it.each([true, false])('accepts the explicit boolean %p', async (enabled) => {
    await expect(errorsFor(enabled)).resolves.toHaveLength(0);
  });
});
