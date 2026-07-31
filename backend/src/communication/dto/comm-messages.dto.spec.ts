import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CommMessagesQueryDto,
  CommCreateMessageDto,
  CommUpdateMessageDto,
} from './comm-messages.dto';

describe('CommCreateMessageDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CommCreateMessageDto, {
      recipient_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      subject: 'Test Subject',
      body: 'Test body',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('should fail without required fields', async () => {
    const errors = await validate(plainToInstance(CommCreateMessageDto, {}));
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects invalid recipient_id UUID', async () => {
    const dto = plainToInstance(CommCreateMessageDto, {
      recipient_id: 'not-a-uuid',
      subject: 's',
      body: 'b',
    });
    const errors = await validate(dto);
    expect(
      errors.find((error) => error.property === 'recipient_id'),
    ).toBeDefined();
  });

  it('rejects subject longer than 200 chars', async () => {
    const dto = plainToInstance(CommCreateMessageDto, {
      recipient_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      subject: 'x'.repeat(201),
      body: 'b',
    });
    const errors = await validate(dto);
    expect(errors.find((error) => error.property === 'subject')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommCreateMessageDto()).not.toThrow();
  });
});

describe('CommMessagesQueryDto', () => {
  it('accepts an empty query', async () => {
    const dto = plainToInstance(CommMessagesQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('parses page/limit values', async () => {
    const dto = plainToInstance(CommMessagesQueryDto, {
      page: '2',
      limit: '10',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(10);
  });

  it.each(['inbox', 'sent', 'archived'])(
    'accepts the %s folder',
    async (folder) => {
      const dto = Object.assign(new CommMessagesQueryDto(), { folder });
      await expect(validate(dto)).resolves.toHaveLength(0);
    },
  );

  it('rejects an unknown folder instead of silently mixing mailboxes', async () => {
    const dto = Object.assign(new CommMessagesQueryDto(), { folder: 'all' });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'folder')).toBe(true);
  });

  it('accepts a bounded mailbox search and rejects an oversized one', async () => {
    const valid = Object.assign(new CommMessagesQueryDto(), {
      search: 'attendance',
    });
    await expect(validate(valid)).resolves.toHaveLength(0);

    const invalid = Object.assign(new CommMessagesQueryDto(), {
      search: 'x'.repeat(201),
    });
    const errors = await validate(invalid);
    expect(errors.some((error) => error.property === 'search')).toBe(true);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommMessagesQueryDto()).not.toThrow();
  });
});

describe('CommUpdateMessageDto', () => {
  it('accepts an empty update', async () => {
    const dto = plainToInstance(CommUpdateMessageDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects body > 5000 chars', async () => {
    const dto = plainToInstance(CommUpdateMessageDto, {
      body: 'x'.repeat(5001),
    });
    const errors = await validate(dto);
    expect(errors.find((error) => error.property === 'body')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommUpdateMessageDto()).not.toThrow();
  });
});
