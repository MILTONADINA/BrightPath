import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LeaveRequestQueryDto } from './leave-request-query.dto';
import { RejectLeaveRequestDto } from './reject-leave-request.dto';
import { DenyLeaveRequestDto } from './deny-leave-request.dto';

const INTENT = 'cd1d578a-16f8-4b58-9fe8-7e80cc47919b';
const STRICT = { whitelist: true, forbidNonWhitelisted: true } as const;

describe('LeaveRequestQueryDto', () => {
  it('accepts the keyset parameters and a status filter', async () => {
    const dto = plainToInstance(LeaveRequestQueryDto, {
      limit: '25',
      after: 'cursor',
      status: 'pending',
    });
    expect(await validate(dto, STRICT)).toHaveLength(0);
  });

  it.each([
    ['sort', 'created_at:asc'],
    ['page', '2'],
    ['before', 'cursor'],
  ])(
    'refuses %s instead of advertising and ignoring it',
    async (key, value) => {
      const dto = plainToInstance(LeaveRequestQueryDto, { [key]: value });
      const errors = await validate(dto, STRICT);
      expect(errors.map((e) => e.property)).toContain(key);
    },
  );
});

describe.each([
  ['RejectLeaveRequestDto', RejectLeaveRequestDto],
  ['DenyLeaveRequestDto', DenyLeaveRequestDto],
])('%s', (_name, Dto) => {
  it('requires intent_id', async () => {
    const errors = await validate(
      plainToInstance(Dto, { reason: 'No cover that week' }),
      STRICT,
    );
    expect(errors.map((e) => e.property)).toContain('intent_id');
  });

  it('refuses a malformed intent_id', async () => {
    const errors = await validate(
      plainToInstance(Dto, { reason: 'No cover', intent_id: 'not-a-uuid' }),
      STRICT,
    );
    expect(errors.map((e) => e.property)).toContain('intent_id');
  });

  it('accepts a well-formed body', async () => {
    const errors = await validate(
      plainToInstance(Dto, { reason: 'No cover', intent_id: INTENT }),
      STRICT,
    );
    expect(errors).toHaveLength(0);
  });
});

describe.each([
  ['RejectLeaveRequestDto', RejectLeaveRequestDto],
  ['DenyLeaveRequestDto', DenyLeaveRequestDto],
])('%s OpenAPI metadata', (_name, Dto) => {
  it('publishes the enforced reason maxLength', () => {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      Dto.prototype,
      'reason',
    ) as { maxLength?: number };
    expect(meta.maxLength).toBe(500);
  });
});
