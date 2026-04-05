import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CommCreateMessageDto } from './comm-messages.dto';

describe('CommCreateMessageDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CommCreateMessageDto, {
      recipient_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      subject: 'Test Subject', body: 'Test body',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without required fields', async () => {
    const dto = plainToInstance(CommCreateMessageDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
