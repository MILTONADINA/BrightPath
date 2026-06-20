import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateAssignmentRemindersDto,
  UpdateAssignmentReminderDto,
} from './create-assignment-reminder.dto';

describe('CreateAssignmentRemindersDto', () => {
  async function errorsForReminder(reminder: unknown) {
    const dto = plainToInstance(CreateAssignmentRemindersDto, {
      reminders: [reminder],
    });
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  }

  it('accepts a valid before_due rule', async () => {
    const errors = await errorsForReminder({
      reminder_type: 'before_due',
      days_offset: 1,
      message_template: 'Due soon',
      is_enabled: true,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects an unknown reminder_type', async () => {
    const errors = await errorsForReminder({
      reminder_type: 'whenever',
      days_offset: 1,
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects a non-integer days_offset', async () => {
    const errors = await errorsForReminder({
      reminder_type: 'before_due',
      days_offset: 1.5,
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty reminders array', async () => {
    const dto = plainToInstance(CreateAssignmentRemindersDto, {
      reminders: [],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reminders')).toBe(true);
  });

  it('strips a client-supplied tenant_id (forbidNonWhitelisted)', async () => {
    const errors = await errorsForReminder({
      reminder_type: 'before_due',
      days_offset: 1,
      tenant_id: 'attacker-tenant',
    });
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('UpdateAssignmentReminderDto', () => {
  it('accepts a partial body', async () => {
    const dto = plainToInstance(UpdateAssignmentReminderDto, {
      is_enabled: false,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unknown reminder_type', async () => {
    const dto = plainToInstance(UpdateAssignmentReminderDto, {
      reminder_type: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reminder_type')).toBe(true);
  });
});
