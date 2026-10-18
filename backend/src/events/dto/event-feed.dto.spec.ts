import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EVENT_FEED_DEFAULT_LIMIT, EventFeedQueryDto } from './event-feed.dto';

describe('EventFeedQueryDto', () => {
  const errors = (value: object) =>
    validate(plainToInstance(EventFeedQueryDto, value));

  it('defaults and coerces a bounded page size', async () => {
    const defaults = plainToInstance(EventFeedQueryDto, {});
    expect(defaults.limit).toBe(EVENT_FEED_DEFAULT_LIMIT);
    await expect(validate(defaults)).resolves.toHaveLength(0);

    const explicit = plainToInstance(EventFeedQueryDto, { limit: '100' });
    expect(explicit.limit).toBe(100);
    await expect(validate(explicit)).resolves.toHaveLength(0);
  });

  it.each([
    { limit: 0 },
    { limit: 101 },
    { limit: 1.5 },
    { after: 'contains=padding' },
    { after: 'x'.repeat(513) },
  ])('rejects an invalid bounded query: %p', async (value) => {
    expect(await errors(value)).not.toHaveLength(0);
  });
});
