import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TrackOnboardingEventDto } from './track-onboarding-event.dto';

describe('TrackOnboardingEventDto', () => {
  it('accepts the complete payload sent by the portal analytics client', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, {
      eventType: 'step_completed',
      stepName: 'school_info',
      startedAt: '2026-07-29T10:00:00.000Z',
      completedAt: '2026-07-29T10:01:30.000Z',
      metadata: { source: 'portal' },
    });

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it('allows onboarding_completed without a step or timestamps', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, {
      eventType: 'onboarding_completed',
    });

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it('rejects the obsolete event field and requires eventType', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, {
      event: 'step_completed',
    });

    const errors = await validate(dto, { whitelist: true });
    expect(errors.some((error) => error.property === 'eventType')).toBe(true);
  });

  it('rejects unsupported event types and malformed optional fields', async () => {
    const dto = plainToInstance(TrackOnboardingEventDto, {
      eventType: 'arbitrary_event',
      stepName: 'x'.repeat(101),
      startedAt: 'not-a-date',
      completedAt: 'also-not-a-date',
      metadata: 'not-an-object',
    });

    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining([
        'eventType',
        'stepName',
        'startedAt',
        'completedAt',
        'metadata',
      ]),
    );
  });
});
