/**
 * Feature 30 FR-019: a port whose family is not on the closed list stays
 * refused and never asks the adapter, which would throw. The list is mocked
 * without these two names, so the case holds before and after they are listed.
 */
import {
  TENANT,
  SCHOOL,
  PERSON,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  ABSENT_OPERATION_EVIDENCE_PIPELINE,
  operationEvidenceCollectorsFrom,
} from '../audit/operation-evidence-collectors.helper';
import { schoolApproversFrom } from './security-approver-bindings.helper';

jest.mock('../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['security.entry_procedures'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: () => {
    throw new Error('APPROVER_FAMILY_UNKNOWN');
  },
}));

const named = () =>
  new NamedApproverService(world().prisma, { user: { tenant_id: TENANT } });

it('refuses a retention publisher without asking the adapter', async () => {
  const adapter = named();
  const asked = jest.spyOn(adapter, 'decision');
  await expect(
    schoolApproversFrom(adapter).isNamedApprover(
      SCHOOL,
      'security.retention_policy',
      PERSON,
    ),
  ).resolves.toBe(false);
  expect(asked).not.toHaveBeenCalled();
});

it('refuses an evidence collector and prompts nobody to name one', async () => {
  const adapter = named();
  const asked = jest.spyOn(adapter, 'decision');
  const collectors = operationEvidenceCollectorsFrom(
    adapter,
    ABSENT_OPERATION_EVIDENCE_PIPELINE,
  );
  await expect(
    collectors.isNamedApprover(SCHOOL, 'operation_evidence_collection', PERSON),
  ).resolves.toBe(false);
  await expect(
    collectors.hasNamedApprover?.(
      SCHOOL,
      'operation_evidence_collection',
      PERSON,
    ),
  ).resolves.toBe(true);
  expect(asked).not.toHaveBeenCalled();
});
