/**
 * Feature 26 US-26.7 / BP-BLUEPRINT-0169-R01-AC-001 (BP-LEGAL-001): reject an
 * activity/clinic/library/boarding operation proposal missing its actors,
 * privacy partition, adverse transitions, offline envelope or manual
 * recovery; sibling file, money and provider effects need separate accepted
 * dependencies.
 */
import {
  OperationProposal,
  ProposalAdmissionContext,
  decideOperationProposal,
} from './operation-proposal-admission.policy';
import { JurisdictionMatrixEntry } from './jurisdiction-matrix.policy';
import { EvidenceRecord, EvidenceRequirement } from './evidence-gate.policy';

const AT = new Date('2026-11-12T00:00:00Z');

const matrixEntry: JurisdictionMatrixEntry = {
  jurisdiction: 'KE',
  dataClass: 'clinic.visit',
  version: 1,
  lawfulPurpose: 'school health care',
  controllerRole: 'school',
  processorRole: 'brightpath',
  basis: 'legal obligation',
  minimumFields: ['student_ref', 'visit_time'],
  residency: 'counsel-approved',
  transfer: 'none',
  rightsHandling: {
    access: 'school',
    export: 'school',
    correction: 'school',
    objection: 'school',
    erasure: 'school',
  },
  retention: 'per matrix',
  legalHold: 'supersedes purge',
  backupTreatment: 'encrypted',
  incidentDeadline: 'counsel-approved',
  approver: 'counsel',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
};

const requirement: EvidenceRequirement = {
  requirementId: 'clinic.legal',
  kind: 'LEGAL',
  subject: 'tenant-a',
};
const record: EvidenceRecord = {
  requirementId: 'clinic.legal',
  kind: 'LEGAL',
  environment: 'PRODUCTION',
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validUntil: null,
  verified: true,
  healthy: true,
  revoked: false,
  subject: 'tenant-a',
};

function complete(over: Partial<OperationProposal> = {}): OperationProposal {
  return {
    operationId: 'clinic.visit.record',
    domain: 'CLINIC',
    actors: [{ role: 'nurse', capability: 'clinic.visit.record' }],
    privacyPartition: {
      jurisdiction: 'KE',
      dataClass: 'clinic.visit',
      audience: ['nurse'],
    },
    adverseTransitions: ['visit voided', 'student transferred'],
    offlineEnvelope: {
      mode: 'ONLINE_ONLY',
      allowlistedRecords: [],
      conflictState: null,
    },
    manualRecovery: { procedureId: 'RB-CLINIC-01', owner: 'school nurse lead' },
    siblingEffects: [],
    ...over,
  };
}

function ctx(
  over: Partial<ProposalAdmissionContext> = {},
): ProposalAdmissionContext {
  return {
    matrixEntries: [matrixEntry],
    acceptedDependencies: [],
    evidenceRequirements: [requirement],
    evidenceRecords: [record],
    at: AT,
    ...over,
  };
}

describe('BP-BLUEPRINT-0169-R01-AC-001 operation proposal admission', () => {
  it('admits a complete proposal with lawful, current evidence', () => {
    const d = decideOperationProposal(complete(), ctx());
    expect(d).toMatchObject({
      admitted: true,
      defects: [],
      siblingEffectsAdmittedByProposal: false,
    });
  });

  it.each([
    ['actors', { actors: [] }, 'ACTORS_MISSING'],
    [
      'actor capability',
      { actors: [{ role: 'nurse', capability: ' ' }] },
      'ACTORS_MISSING',
    ],
    [
      'privacy partition',
      { privacyPartition: null },
      'PRIVACY_PARTITION_MISSING',
    ],
    [
      'partition audience',
      {
        privacyPartition: {
          jurisdiction: 'KE',
          dataClass: 'clinic.visit',
          audience: [],
        },
      },
      'PRIVACY_PARTITION_MISSING',
    ],
    [
      'adverse transitions',
      { adverseTransitions: [] },
      'ADVERSE_TRANSITIONS_MISSING',
    ],
    ['offline envelope', { offlineEnvelope: null }, 'OFFLINE_ENVELOPE_MISSING'],
    [
      'offline capture conflict state',
      {
        offlineEnvelope: {
          mode: 'OFFLINE_CAPTURE' as const,
          allowlistedRecords: ['visit'],
          conflictState: null,
        },
      },
      'OFFLINE_ENVELOPE_MISSING',
    ],
    ['manual recovery', { manualRecovery: null }, 'MANUAL_RECOVERY_MISSING'],
  ])('rejects a proposal missing its %s', (_l, over, defect) => {
    const d = decideOperationProposal(
      complete(over as Partial<OperationProposal>),
      ctx(),
    );
    expect(d.admitted).toBe(false);
    expect(d.defects.map((x) => x.defect)).toContain(defect);
  });

  it.each(['ACTIVITY', 'LIBRARY', 'BOARDING'] as const)(
    'applies the same rule to a %s proposal',
    (domain) => {
      const d = decideOperationProposal(
        complete({ domain, actors: [] }),
        ctx(),
      );
      expect(d.admitted).toBe(false);
    },
  );

  it('rejects an unknown domain', () => {
    expect(
      decideOperationProposal(complete({ domain: 'CAFETERIA' }), ctx())
        .admitted,
    ).toBe(false);
  });

  it('rejects a privacy partition with no effective matrix entry', () => {
    const d = decideOperationProposal(complete(), ctx({ matrixEntries: [] }));
    expect(d.defects.map((x) => x.defect)).toContain(
      'PRIVACY_PARTITION_NO_MATRIX_ENTRY',
    );
  });

  it.each(['FILE', 'MONEY', 'PROVIDER'] as const)(
    'requires a separately accepted dependency for a sibling %s effect',
    (kind) => {
      const proposal = complete({
        siblingEffects: [{ kind, dependencyId: `dep-${kind}` }],
      });
      const missing = decideOperationProposal(proposal, ctx());
      expect(missing.admitted).toBe(false);
      expect(missing.defects).toContainEqual({
        defect: 'SIBLING_EFFECT_DEPENDENCY_MISSING',
        detail: kind,
      });

      const unaccepted = decideOperationProposal(
        proposal,
        ctx({
          acceptedDependencies: [
            { dependencyId: `dep-${kind}`, kind, accepted: false },
          ],
        }),
      );
      expect(unaccepted.admitted).toBe(false);

      const wrongKind = decideOperationProposal(
        proposal,
        ctx({
          acceptedDependencies: [
            {
              dependencyId: `dep-${kind}`,
              kind: kind === 'FILE' ? 'MONEY' : 'FILE',
              accepted: true,
            },
          ],
        }),
      );
      expect(wrongKind.admitted).toBe(false);

      const accepted = decideOperationProposal(
        proposal,
        ctx({
          acceptedDependencies: [
            { dependencyId: `dep-${kind}`, kind, accepted: true },
          ],
        }),
      );
      expect(accepted.admitted).toBe(true);
      expect(accepted.siblingEffectsAdmittedByProposal).toBe(false);
    },
  );

  it('rejects when evidence is sandbox-only or undeclared', () => {
    const sandbox = decideOperationProposal(
      complete(),
      ctx({ evidenceRecords: [{ ...record, environment: 'SANDBOX' }] }),
    );
    expect(sandbox.defects.map((x) => x.defect)).toContain('EVIDENCE_DEFECT');
    const undeclared = decideOperationProposal(
      complete(),
      ctx({ evidenceRequirements: [] }),
    );
    expect(undeclared.admitted).toBe(false);
  });
});
