import {
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../../../departments/school-records/approver-binding.spec-helper';
import {
  SCHOOL_RECORD_APPROVERS,
  type SchoolRecordApprovers,
  type SchoolRecordDrafters,
} from '../../../departments/school-records/school-record.types';
import { MilestoneDefinitionController } from './milestone-definition.controller';
import { MilestoneDefinitionModule } from './milestone-definition.module';
import { MILESTONE_DEFINITION_DRAFTERS } from './milestone-definition.service';

/** SIMULATION: see departments/school-records/department-membership.module.spec.ts. */
jest.mock('../../../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['developmental_milestone'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

async function setup() {
  const w = world();
  w.nominated({
    operations: ['school.named_approver.developmental_milestone'],
  });
  return compileForRequest(MilestoneDefinitionModule, w.db);
}

describe('MilestoneDefinitionModule wiring (SR-003)', () => {
  it('compiles with its real providers and resolves its controller', async () => {
    const module = await setup();
    await expect(
      module.resolve(MilestoneDefinitionController),
    ).resolves.toBeInstanceOf(MilestoneDefinitionController);
  });

  it('binds the port to the school-named grant: named admitted, drafter and sibling refused', async () => {
    const module = await setup();
    const port = await module.resolve<SchoolRecordApprovers>(
      SCHOOL_RECORD_APPROVERS,
    );
    const ask = (school: string, person: string) =>
      port.isNamedApprover(school, 'developmental_milestone', person);
    await expect(ask(SCHOOL, PERSON)).resolves.toBe(true);
    await expect(ask(SCHOOL, OTHER)).resolves.toBe(false);
    await expect(ask(SIBLING, PERSON)).resolves.toBe(false);
  });

  it('leaves the drafting port unbound: it names no school', async () => {
    const module = await setup();
    const drafters = await module.resolve<SchoolRecordDrafters>(
      MILESTONE_DEFINITION_DRAFTERS,
    );
    await expect(drafters.draftingSchools(TENANT, PERSON)).resolves.toEqual([]);
  });
});
