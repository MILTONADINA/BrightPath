import {
  ADMIN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from './approver-binding.spec-helper';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipModule } from './department-membership.module';
import { DepartmentMembershipService } from './department-membership.service';
import {
  SCHOOL_RECORD_APPROVERS,
  type SchoolRecordApprovers,
} from './school-record.types';

/**
 * SIMULATION: `staff_department` is not yet in the closed APPROVER_FAMILIES
 * list (owned by approver-grants; on the wiring owner's list). The list is
 * replaced as if it were added; the rest of the real adapter decides. On the
 * real list the port answers no for this family.
 */
jest.mock('../../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['staff_department'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

const VERSION = '40000000-0000-4000-8000-000000000001';
const INTENT = '40000000-0000-4000-8000-000000000002';

async function setup() {
  const w = world();
  const version = {
    id: VERSION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'staff_department',
    record_key: 'key',
    version_no: 1,
    drafted_by: OTHER,
    subject_user_id: ADMIN,
    ends: false,
    effective_from: NOW,
    reason: 'probe',
    indicators: [],
    publication: null as null | Record<string, unknown>,
  };
  const published = jest.fn(({ data }: { data: Record<string, unknown> }) => {
    version.publication = { ...data, published_at: NOW };
    return Promise.resolve(version.publication);
  });
  Object.assign(w.db, {
    schools: { findFirst: jest.fn(() => Promise.resolve(null)) },
    school_record_versions: {
      findFirst: jest.fn(({ where }: { where: { publication?: object } }) =>
        Promise.resolve(where.publication ? null : version),
      ),
    },
    school_record_publications: {
      findFirst: jest.fn(() => Promise.resolve(null)),
      create: published,
    },
  });
  const grant = w.nominated({
    operations: ['school.named_approver.staff_department'],
  });
  const module = await compileForRequest(DepartmentMembershipModule, w.db);
  const service = await module.resolve(DepartmentMembershipService);
  const publish = (personId: string) =>
    service.publish({ tenantId: TENANT, userId: personId }, VERSION, {
      school_id: SCHOOL,
      intent_id: INTENT,
    });
  return { w, grant, module, service, publish, published };
}

describe('DepartmentMembershipModule wiring (SR-003)', () => {
  it('compiles with its real providers and resolves its controller', async () => {
    const { module } = await setup();
    await expect(
      module.resolve(DepartmentMembershipController),
    ).resolves.toBeInstanceOf(DepartmentMembershipController);
  });

  it('binds the port to the school-named grant: named admitted, drafter and sibling refused', async () => {
    const { module } = await setup();
    const port = await module.resolve<SchoolRecordApprovers>(
      SCHOOL_RECORD_APPROVERS,
    );
    const ask = (school: string, person: string) =>
      port.isNamedApprover(school, 'staff_department', person);
    await expect(ask(SCHOOL, PERSON)).resolves.toBe(true);
    await expect(ask(SCHOOL, OTHER)).resolves.toBe(false);
    await expect(ask(SIBLING, PERSON)).resolves.toBe(false);
  });

  it('publishes for the named person and refuses the unnamed drafter', async () => {
    const { publish, published } = await setup();
    await expect(publish(OTHER)).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
    expect(published).not.toHaveBeenCalled();
    await expect(publish(PERSON)).resolves.toMatchObject({
      published_by: PERSON,
    });
  });

  it('refuses when the nomination is withdrawn before the publication is written', async () => {
    const { w, grant, publish, published } = await setup();
    const run = w.db.$transaction.getMockImplementation();
    w.db.$transaction.mockImplementationOnce((fn) => {
      w.db.access_grant_revocations.rows.push({
        grant_id: grant.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
      return run!(fn);
    });
    await expect(publish(PERSON)).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
    expect(published).not.toHaveBeenCalled();
  });

  it('leaves drafting refused: no capability grant source is bound', async () => {
    const { service } = await setup();
    await expect(
      service.draft(
        { tenantId: TENANT, userId: ADMIN },
        {
          school_id: SCHOOL,
          intent_id: INTENT,
          effective_from: NOW.toISOString(),
          reason: 'probe',
          staff_id: PERSON,
          department_id: OTHER,
        },
      ),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.DRAFT_NOT_ALLOWED' },
    });
  });
});
