import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { RoleGrantIssueDto, RoleGrantRevokeDto } from './dto/role-grants.dto';
import { SCHOOL_A, STAFF, TENANT_A } from './role-grants.spec-helper';

/** BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 DTO validation through the real pipe. */
const pipe = new BrightPathValidationPipe();
const body = (metatype: unknown, value: unknown) =>
  pipe.transform(value, { type: 'body', metatype: metatype as never });

describe('BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 DTOs', () => {
  const valid = {
    intent_id: '5a000000-0000-4000-8000-00000000005a',
    principal_id: STAFF,
    role: 'teacher',
    organization_id: SCHOOL_A,
    tenant_id: TENANT_A,
    effective_to: '2027-01-01T00:00:00.000Z',
  };

  it('accepts the declared authority inputs (role, organization_id, tenant_id)', async () => {
    await expect(body(RoleGrantIssueDto, valid)).resolves.toMatchObject({
      role: 'teacher',
    });
    await expect(
      body(RoleGrantRevokeDto, {
        intent_id: valid.intent_id,
        tenant_id: TENANT_A,
        reason: 'left',
      }),
    ).resolves.toBeDefined();
  });

  it.each([
    [{ role: 'principal' }],
    [{ role: 'platform_admin' }],
    [{ intent_id: 'nope' }],
    [{ organization_id: undefined }],
    [{ effective_to: 'tomorrow' }],
  ])('rejects %p', async (over) => {
    await expect(
      body(RoleGrantIssueDto, { ...valid, ...over }),
    ).rejects.toBeDefined();
  });

  it('rejects an undeclared authority field (roles, permissions)', async () => {
    await expect(
      body(RoleGrantIssueDto, { ...valid, permissions: ['*'] }),
    ).rejects.toBeDefined();
  });
});
