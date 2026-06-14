import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateLeaveRequestDto, LeaveType } from './create-leave-request.dto';

const TENANT = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
const STAFF = 'b2c3d4e5-f6a7-8901-bcde-f12345678901';

const base = (overrides: Record<string, unknown> = {}) => ({
  tenant_id: TENANT,
  staff_id: STAFF,
  leave_type: LeaveType.ANNUAL,
  start_date: '2025-06-01',
  end_date: '2025-06-10',
  total_days: 10,
  reason: 'Family vacation',
  ...overrides,
});

describe('CreateLeaveRequestDto', () => {
  it('validates a well-formed DTO (with and without attachment_url)', async () => {
    const withDoc = plainToInstance(
      CreateLeaveRequestDto,
      base({ attachment_url: 'https://storage.example.com/docs/cert.pdf' }),
    );
    const withoutDoc = plainToInstance(CreateLeaveRequestDto, base());
    expect(await validate(withDoc)).toHaveLength(0);
    expect(await validate(withoutDoc)).toHaveLength(0);
  });

  // ===================== R35-03 unbounded free-text =====================
  it('R35-03: rejects a reason longer than 2000 chars', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ reason: 'x'.repeat(2001) }),
    );
    const errors = await validate(dto);
    const reasonError = errors.find((e) => e.property === 'reason');
    expect(reasonError).toBeDefined();
    expect(reasonError?.constraints).toHaveProperty('maxLength');
  });

  it('R35-03: accepts a reason at the 2000-char boundary', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ reason: 'x'.repeat(2000) }),
    );
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'reason')).toBeUndefined();
  });

  it('R35-03: rejects total_days above 366', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ total_days: 367 }),
    );
    const errors = await validate(dto);
    const daysError = errors.find((e) => e.property === 'total_days');
    expect(daysError).toBeDefined();
    expect(daysError?.constraints).toHaveProperty('max');
  });

  // ===================== R35-02 attachment_url bounds =====================
  it('R35-02: rejects a non-URL attachment_url', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ attachment_url: 'not a url' }),
    );
    const errors = await validate(dto);
    const urlError = errors.find((e) => e.property === 'attachment_url');
    expect(urlError).toBeDefined();
    expect(urlError?.constraints).toHaveProperty('isUrl');
  });

  it('R35-02: rejects an over-length attachment_url (>2048)', async () => {
    const longUrl = `https://storage.example.com/${'a'.repeat(2048)}`;
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ attachment_url: longUrl }),
    );
    const errors = await validate(dto);
    const urlError = errors.find((e) => e.property === 'attachment_url');
    expect(urlError).toBeDefined();
    expect(urlError?.constraints).toHaveProperty('maxLength');
  });
});
