import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { DECORATORS } from '@nestjs/swagger';
import {
  CreateLeaveRequestDto,
  LeaveEvidenceDto,
  LeaveType,
} from './create-leave-request.dto';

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
  intent_id: 'cd1d578a-16f8-4b58-9fe8-7e80cc47919b',
  ...overrides,
});

describe('CreateLeaveRequestDto', () => {
  it('validates a well-formed DTO', async () => {
    const dto = plainToInstance(CreateLeaveRequestDto, base());
    expect(await validate(dto)).toHaveLength(0);
  });

  it('does not publish the server-stamped tenant_id and staff_id as request properties', () => {
    const published = (
      (Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES_ARRAY,
        CreateLeaveRequestDto.prototype,
      ) as string[] | undefined) ?? []
    ).map((p) => p.slice(1));

    expect(published).toContain('leave_type');
    expect(published).not.toContain('tenant_id');
    expect(published).not.toContain('staff_id');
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
  it('rejects an empty reason', async () => {
    const dto = plainToInstance(CreateLeaveRequestDto, base({ reason: '' }));
    const errors = await validate(dto);
    const reasonError = errors.find((e) => e.property === 'reason');
    expect(reasonError?.constraints).toHaveProperty('minLength');
  });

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

  it.each(['1', '2.5', '10.25', '0366', '3660.5'])(
    'accepts requested_days %s',
    async (value) => {
      const dto = plainToInstance(
        CreateLeaveRequestDto,
        base({ requested_days: value }),
      );
      const errors = await validate(dto);
      expect(
        errors.find((e) => e.property === 'requested_days'),
      ).toBeUndefined();
    },
  );

  it.each(['', '-1', '1.', '.5', '1.234', '12345', '1e2', '1,5', ' 2', '2 '])(
    'rejects requested_days %j',
    async (value) => {
      const dto = plainToInstance(
        CreateLeaveRequestDto,
        base({ requested_days: value }),
      );
      const errors = await validate(dto);
      expect(errors.find((e) => e.property === 'requested_days')).toBeDefined();
    },
  );

  // ===================== no URL travels in a generic field =================
  // Evidence is a category plus a typed reference (BLUEPRINT 8.1): the legacy
  // `attachment_url` wire field (which was stored in supporting_document_url) is
  // no longer a field, so the global whitelist refuses it outright.
  it.each([
    'https://storage.example.com/docs/cert.pdf',
    'not a url',
    `https://storage.example.com/${'a'.repeat(2048)}`,
  ])('refuses the retired attachment_url field (%s)', async (value) => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ attachment_url: value }),
    );
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.find((e) => e.property === 'attachment_url')).toBeDefined();
  });

  it('refuses supporting_document_url the same way', async () => {
    const dto = plainToInstance(
      CreateLeaveRequestDto,
      base({ supporting_document_url: 'https://files.example/cert.pdf' }),
    );
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(
      errors.find((e) => e.property === 'supporting_document_url'),
    ).toBeDefined();
  });

  // The URL bounds R35-02 put on attachment_url now live on the typed evidence
  // reference, with the same constraint-specific assertions.
  describe('evidence.reference bounds (successor of R35-02 attachment_url)', () => {
    const evidence = (reference: string) =>
      plainToInstance(LeaveEvidenceDto, { category: 'HEALTH', reference });

    it('accepts a plain paper-form reference', async () => {
      expect(await validate(evidence('FORM-2026/118'))).toHaveLength(0);
    });

    it('rejects a URL reference with the matches constraint', async () => {
      const errors = await validate(
        evidence('https://storage.example.com/docs/cert.pdf'),
      );
      const refError = errors.find((e) => e.property === 'reference');
      expect(refError).toBeDefined();
      expect(refError?.constraints).toHaveProperty('matches');
    });

    it('rejects an over-length reference (>200) with the maxLength constraint', async () => {
      const errors = await validate(evidence('a'.repeat(201)));
      const refError = errors.find((e) => e.property === 'reference');
      expect(refError).toBeDefined();
      expect(refError?.constraints).toHaveProperty('maxLength');
    });
  });
});
