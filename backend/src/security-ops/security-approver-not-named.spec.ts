import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { OperationEvidencePublicationService } from '../audit/operation-evidence-publication.service';
import { OperationEvidencePublicationReader } from '../audit/operation-evidence-publication-reader.service';
import { artifactDigest } from '../audit/api-provider-observability.helper';
import {
  ACTOR,
  DECISION_ID,
  NOW,
  decision,
  lifecycleFixture,
  publication,
} from './security-governed-lifecycle.spec-helper';

const refusal = (code: string, family: string) => ({
  response: { code, prompt: 'name_approver', family },
});

describe('a school that has named nobody is told so (FR-027, feature 55 FR-018)', () => {
  it('refuses both lifecycle writers with the operation to name someone for', async () => {
    const f = lifecycleFixture();
    const source = {
      ...f.authority,
      hasNamedApprover: jest.fn().mockResolvedValue(false),
    };
    const types = new SecurityGovernedConfigurationService(
      asPrisma(f.db),
      source,
    );
    const safety = new FacilitySafetyDecisionService(asPrisma(f.db), source);
    await expect(
      types.publishWorkOrderType(ACTOR, publication, NOW),
    ).rejects.toMatchObject(
      refusal(
        'SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED',
        'facility.workorder_type.publish',
      ),
    );
    await expect(safety.record(ACTOR, decision, NOW)).rejects.toMatchObject(
      refusal(
        'SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED',
        'facility.workorder.safety.record',
      ),
    );
    expect(source.hasNamedApprover).toHaveBeenCalledWith(
      ACTOR.schoolId,
      'facility.workorder_type.publish',
      ACTOR.userId,
      expect.anything(),
    );
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('refuses round assignment issue and list with the family to name someone for', async () => {
    const f = lifecycleFixture();
    const service = new SecurityRoundAssignmentLifecycleService(
      asPrisma(f.db),
      {
        isNamedApprover: jest.fn().mockResolvedValue(false),
        hasNamedApprover: jest.fn().mockResolvedValue(false),
      },
    );
    const expected = refusal(
      'SECURITY_ROUND_APPROVER_NOT_NAMED',
      'security.round_assignments',
    );
    await expect(
      service.issue(
        ACTOR,
        {
          id: DECISION_ID,
          roundId: publication.id,
          officerId: '10000000-0000-4000-8000-000000000007',
          windowStart: '2026-12-22T08:00:00Z',
          windowEnd: '2026-12-22T10:00:00Z',
          requiredCheckpoints: ['Gate A'],
          completionRule: {
            requireLocationFix: true,
            requireCaptureInWindow: true,
            allowLate: false,
          },
          reasonReference: 'plan-1',
          evidenceReference: 'evidence-1',
        },
        NOW,
      ),
    ).rejects.toMatchObject(expected);
    await expect(service.list(ACTOR, {})).rejects.toMatchObject(expected);
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('refuses evidence publication and list with the family to name someone for', async () => {
    const f = lifecycleFixture();
    const binding = {
      treeHash: 'a'.repeat(40),
      catalogueDigest: 'b'.repeat(64),
      environment: 'test',
    };
    const source = {
      isNamedApprover: jest.fn().mockResolvedValue(false),
      hasNamedApprover: jest.fn().mockResolvedValue(false),
      currentBinding: () => binding,
      validateEvidence: jest.fn(),
    };
    const expected = refusal(
      'OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED',
      'operation_evidence_collection',
    );
    await expect(
      new OperationEvidencePublicationService(asPrisma(f.db), source).record(
        ACTOR,
        {
          id: DECISION_ID,
          operationId: 'school.operation-1',
          linkKind: 'requirement',
          evidenceKind: null,
          declaredEvidenceKinds: [],
          reference: 'requirement-1',
          artifactDigest: artifactDigest(binding)!,
          producerId: '10000000-0000-4000-8000-000000000007',
          supersedesId: null,
          reasonReference: 'collection-1',
          provenanceReference: 'pipeline-run-1',
          effectiveFrom: '2026-12-22T08:00:00Z',
          effectiveTo: '2027-01-01T00:00:00Z',
        },
        NOW,
      ),
    ).rejects.toMatchObject(expected);
    await expect(
      new OperationEvidencePublicationReader(asPrisma(f.db), source).list(
        ACTOR,
        {},
      ),
    ).rejects.toMatchObject(expected);
    expect(f.db.writtenTables()).toEqual([]);
  });
});
