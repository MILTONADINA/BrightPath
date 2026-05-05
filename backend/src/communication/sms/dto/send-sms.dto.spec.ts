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
});
