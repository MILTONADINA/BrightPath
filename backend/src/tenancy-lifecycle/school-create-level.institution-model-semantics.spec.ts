/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001 for the feature 36 school create: the new
 * leaf's schools profile carries the validated level (never derived from
 * school_type); an omitted level is null; an out-of-vocabulary level is 400.
 */
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { TenancyLifecycleCreateSchoolDto } from './dto/school-create.dto';
import { SchoolCreateService } from './school-create.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ROOT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const scope = { tenantWide: false, organizationIds: [ROOT] };

const pipe = new BrightPathValidationPipe();
const body = (metatype: new () => object) => ({
  type: 'body' as const,
  metatype,
  data: '',
});

function harness() {
  const schools: Record<string, unknown>[] = [];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    organizations: {
      findFirst: jest.fn().mockResolvedValue({
        id: ROOT,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
      }),
      create: jest.fn().mockResolvedValue({ id: 'leaf-1' }),
    },
    schools: {
      create: jest.fn(({ data }) => {
        schools.push(data);
        return Promise.resolve({ id: 'school-1' });
      }),
    },
    school_creations: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'c-1', created_at: new Date(), ...data }),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { service: new SchoolCreateService(prisma as never), schools, tx };
}

const dto = (over: Record<string, unknown> = {}) => ({
  group_root_id: ROOT,
  display_name: 'Hillside',
  school_type: 'primary' as const,
  intent_id: 'create-level-1',
  ...over,
});

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 school create writes schools.level', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the created school carries the validated level', async () => {
    const h = harness();
    await h.service.create(
      TENANT,
      ACTOR,
      scope,
      dto({ institution_level: 'junior-secondary' }) as never,
    );
    expect(h.schools).toEqual([
      expect.objectContaining({
        organization_id: 'leaf-1',
        type: 'primary',
        level: 'junior-secondary',
      }),
    ]);
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an omitted level is null (fail closed), not derived from school_type', async () => {
    const h = harness();
    await h.service.create(TENANT, ACTOR, scope, dto() as never);
    expect(h.schools[0]).toMatchObject({ type: 'primary', level: null });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 an out-of-vocabulary level is rejected 400', async () => {
    for (const level of ['k12', 'pre_primary', 'Secondary']) {
      await expect(
        pipe.transform(
          dto({ institution_level: level }),
          body(TenancyLifecycleCreateSchoolDto),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION.FIELD_INVALID',
      });
    }
    await expect(
      pipe.transform(
        dto({ institution_level: 'secondary' }),
        body(TenancyLifecycleCreateSchoolDto),
      ),
    ).resolves.toBeInstanceOf(TenancyLifecycleCreateSchoolDto);
  });
});
