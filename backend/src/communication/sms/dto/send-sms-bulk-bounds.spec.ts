import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SendBulkSmsDto } from './send-sms.dto';

// R61-01: the bulk SMS body fans out across a server-resolved recipient group
// (all_parents = the whole tenant parent list), so an unbounded message inflates
// billable segment count on every recipient. These bounds mirror SendSmsDto.

const UUID = '11111111-1111-4111-8111-111111111111';

function build(overrides: Partial<Record<string, unknown>> = {}) {
  return plainToInstance(SendBulkSmsDto, {
    recipientType: 'all_parents',
    message: 'hello',
    ...overrides,
  });
}

describe('SendBulkSmsDto bounds (R61-01)', () => {
  it('accepts a message at the 1600-char cap', async () => {
    const errors = await validate(build({ message: 'a'.repeat(1600) }));
    expect(errors).toHaveLength(0);
  });

  it('rejects a message over 1600 chars', async () => {
    const errors = await validate(build({ message: 'a'.repeat(1601) }));
    const messageError = errors.find((e) => e.property === 'message');
    expect(messageError?.constraints).toHaveProperty('maxLength');
  });

  it('accepts filterIds of valid UUIDs', async () => {
    const errors = await validate(
      build({ recipientType: 'class', filterIds: [UUID, UUID] }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-UUID in filterIds', async () => {
    const errors = await validate(
      build({ recipientType: 'class', filterIds: ['class-1'] }),
    );
    const filterError = errors.find((e) => e.property === 'filterIds');
    expect(filterError?.constraints).toHaveProperty('isUuid');
  });

  it('rejects more than 200 filterIds', async () => {
    const errors = await validate(
      build({ recipientType: 'class', filterIds: Array(201).fill(UUID) }),
    );
    const filterError = errors.find((e) => e.property === 'filterIds');
    expect(filterError?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('allows filterIds to be omitted', async () => {
    const errors = await validate(build());
    expect(errors).toHaveLength(0);
  });

  it('accepts an explicit emergency intent', async () => {
    const errors = await validate(build({ intent: 'emergency' }));
    expect(errors).toHaveLength(0);
  });

  it('rejects an unknown broadcast intent', async () => {
    const errors = await validate(build({ intent: 'marketing' }));
    const intentError = errors.find((e) => e.property === 'intent');
    expect(intentError?.constraints).toHaveProperty('isEnum');
  });
});
