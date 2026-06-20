import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateLeaveRequestDto, LeaveType } from './create-leave-request.dto';

const STAFF = 'b2c3d4e5-f6a7-8901-bcde-f12345678901';

// R38-05: tenant_id is server-authoritative — the controller stamps it AFTER
// validation, so the client never sends it. The base payload therefore omits
// tenant_id and must still validate.
const base = (overrides: Record<string, unknown> = {}) => ({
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

  // ===================== R38-05 tenant_id server-authoritative =============
  it('R38-05: validates a payload WITHOUT tenant_id (server-authoritative)', async () => {
    // The portal never sends tenant_id; the controller stamps it post-validation.
    const dto = plainToInstance(CreateLeaveRequestDto, base());
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'tenant_id')).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('R38-05: still accepts a payload that DOES carry a valid tenant_id', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' }),
    );
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'tenant_id')).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('R38-05: rejects a malformed tenant_id when one is supplied', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ tenant_id: 'not-a-uuid' }),
    );
    const errors = await validate(dto);
    const tenantError = errors.find((e) => e.property === 'tenant_id');
    expect(tenantError).toBeDefined();
    expect(tenantError?.constraints).toHaveProperty('isUuid');
  });

  // ===================== staff_id server-authoritative =====================
  it('validates a payload WITHOUT staff_id (self-service — resolved server-side)', async () => {
    // The create endpoint is @SkipRoles self-service: the controller resolves
    // the caller's own staff PK from the JWT and stamps staff_id AFTER
    // validation, so the client never sends it (and has no valid UUID to send).
    const { staff_id: _omit, ...noStaff } = base();
    const dto = plainToInstance(CreateLeaveRequestDto, noStaff);
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'staff_id')).toBeUndefined();
    expect(errors).toHaveLength(0);
  });

  it('rejects a malformed staff_id when one is supplied', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ staff_id: 'not-a-uuid' }),
    );
    const errors = await validate(dto);
    const staffError = errors.find((e) => e.property === 'staff_id');
    expect(staffError).toBeDefined();
    expect(staffError?.constraints).toHaveProperty('isUuid');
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

  it('rejects a fractional total_days (column is Int — must validate as @IsInt)', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ total_days: 5.5 }),
    );
    const errors = await validate(dto);
    const daysError = errors.find((e) => e.property === 'total_days');
    expect(daysError).toBeDefined();
    expect(daysError?.constraints).toHaveProperty('isInt');
  });

  it('accepts an integer total_days', async () => {
    const dto = plainToInstance(CreateLeaveRequestDto, base({ total_days: 7 }));
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'total_days')).toBeUndefined();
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
