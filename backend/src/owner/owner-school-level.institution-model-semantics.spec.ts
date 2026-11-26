/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001 for the owner school create: the created
 * school carries the validated level; the free-text level is now the closed
 * vocabulary, so an out-of-vocabulary level is 400.
 */
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { CreateSchoolDto } from './dto/create-school.dto';
import { createOwnerSchool } from './owner-school-provisioning.helper';

jest.mock('../common/organization-tenant-guard', () => ({
  assertOrganizationInTenant: jest.fn().mockResolvedValue(undefined),
}));

const pipe = new BrightPathValidationPipe();
const body = (metatype: new () => object) => ({
  type: 'body' as const,
  metatype,
  data: '',
});

function fake() {
  const p: Record<string, any> = {
    organizations: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'g1',
        type: 'group',
        parent_organization_id: null,
      }),
      create: jest.fn().mockResolvedValue({ id: 'leaf' }),
    },
    schools: {
      create: jest.fn(({ data }) => Promise.resolve({ id: 'school', ...data })),
    },
  };
  p.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(p));
  return p;
}

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 owner school create writes schools.level', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the created school carries the validated level', async () => {
    const p = fake();
    const school = await createOwnerSchool(
      p as never,
      'g1',
      't1',
      { name: 'S', level: 'pre-primary' },
      'u1',
      'school.operation.level-01',
    );
    expect(p.schools.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        level: 'pre-primary',
        tenant_id: 't1',
        organization_id: 'leaf',
      }),
    });
    expect(school).toMatchObject({ level: 'pre-primary' });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an out-of-vocabulary level is rejected 400', async () => {
    for (const level of ['k12', 'Primary', 'pre_primary']) {
      await expect(
        pipe.transform({ name: 'S', level }, body(CreateSchoolDto)),
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION.FIELD_INVALID',
      });
    }
    await expect(
      pipe.transform({ name: 'S', level: 'tvet' }, body(CreateSchoolDto)),
    ).resolves.toBeInstanceOf(CreateSchoolDto);
  });
});
