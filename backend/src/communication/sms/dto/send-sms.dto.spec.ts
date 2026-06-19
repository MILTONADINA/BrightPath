import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SendSmsDto } from './send-sms.dto';

describe('SendSmsDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(SendSmsDto, {
      recipients: [{ phone: '+254712345678' }],
      message: 'Hello',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without message', async () => {
    const dto = plainToInstance(SendSmsDto, {
      recipients: [{ phone: '+254712345678' }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  // R4-08: recipients drives one paid external SMS each — must be capped.
  it('should reject more than 100 recipients (@ArrayMaxSize)', async () => {
    const dto = plainToInstance(SendSmsDto, {
      recipients: Array.from({ length: 101 }, () => ({
        phone: '+254712345678',
      })),
      message: 'Hello',
    });
    const errors = await validate(dto);
    const recipientsErr = errors.find((e) => e.property === 'recipients');
    expect(recipientsErr?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('should accept exactly 100 recipients', async () => {
    const dto = plainToInstance(SendSmsDto, {
      recipients: Array.from({ length: 100 }, () => ({
        phone: '+254712345678',
      })),
      message: 'Hello',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // R4-08: an enormous message inflates billable segments per recipient.
  it('should reject a message longer than 1600 chars (@MaxLength)', async () => {
    const dto = plainToInstance(SendSmsDto, {
      recipients: [{ phone: '+254712345678' }],
      message: 'x'.repeat(1601),
    });
    const errors = await validate(dto);
    const messageErr = errors.find((e) => e.property === 'message');
    expect(messageErr?.constraints).toHaveProperty('maxLength');
  });
});
