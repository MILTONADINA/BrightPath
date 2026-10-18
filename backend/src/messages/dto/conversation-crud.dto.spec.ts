import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SendConversationMessageDto } from './conversation-crud.dto';

describe('SendConversationMessageDto idempotency contract', () => {
  it('requires a stable clientMessageId for every logical send', async () => {
    const missing = await validate(
      plainToInstance(SendConversationMessageDto, { content: 'hello' }),
    );
    expect(missing.some((error) => error.property === 'clientMessageId')).toBe(
      true,
    );

    const valid = await validate(
      plainToInstance(SendConversationMessageDto, {
        content: 'hello',
        clientMessageId: 'logical-send-1',
      }),
    );
    expect(valid).toEqual([]);
  });

  it('bounds the key to the applied varchar(64) contract', async () => {
    const errors = await validate(
      plainToInstance(SendConversationMessageDto, {
        content: 'hello',
        clientMessageId: 'x'.repeat(65),
      }),
    );
    expect(errors.some((error) => error.property === 'clientMessageId')).toBe(
      true,
    );
  });
});
