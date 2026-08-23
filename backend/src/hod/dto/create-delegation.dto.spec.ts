import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateDelegationDto } from './create-delegation.dto';

// delegate_id maps to a @db.Uuid FK column. @IsUUID rejects non-uuid input at
// the boundary (400) instead of letting it 500 inside the insert (Postgres
// 22P02 invalid input syntax for type uuid). Valid v4 UUID: version nibble 4,
// variant nibble in [89ab].
const validDelegateId = '11111111-1111-4111-8111-111111111111';

describe('CreateDelegationDto', () => {
  it('passes with a valid uuid delegate_id', async () => {
    const dto = plainToInstance(CreateDelegationDto, {
      delegate_id: validDelegateId,
      permission_scope: { permission: 'verify_grades' },
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-uuid delegate_id', async () => {
    const dto = plainToInstance(CreateDelegationDto, {
      delegate_id: 'not-a-uuid',
      permission_scope: { permission: 'verify_grades' },
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'delegate_id');
    expect(err?.constraints).toHaveProperty('isUuid');
  });

  it('rejects a reason longer than 1000 chars', async () => {
    const dto = plainToInstance(CreateDelegationDto, {
      delegate_id: validDelegateId,
      permission_scope: { permission: 'verify_grades' },
      reason: 'r'.repeat(1001),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'reason');
    expect(err?.constraints).toHaveProperty('maxLength');
  });

  it('rejects an unknown permission key', async () => {
    const dto = plainToInstance(CreateDelegationDto, {
      delegate_id: validDelegateId,
      permission_scope: { permission: 'become_principal' },
    });
    const errors = await validate(dto);
    expect(errors).not.toHaveLength(0);
    expect(errors[0].children?.[0].constraints).toHaveProperty('isIn');
  });

  it.each([
    'approve_courses',
    'send_communications',
    'view_reports',
    'manage_staff',
  ])('rejects the unenforced permission key %s', async (permission) => {
    const dto = plainToInstance(CreateDelegationDto, {
      delegate_id: validDelegateId,
      permission_scope: { permission },
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
    expect(errors[0].children?.[0].constraints).toHaveProperty('isIn');
  });
});
