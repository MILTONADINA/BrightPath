import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { PROFILE_MANIFEST_SCHEMA } from './manifest-admission.helper';
import {
  practiceBaselineBody,
  practiceBaselineContract,
  type PracticeBaselineInput,
} from './practice-baseline-manifest.helper';
import {
  PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
  PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND,
  PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
  type PrePrincipalResponseProof,
} from './pre-principal-response-evidence.helper';
import { deploymentTargetKey } from './release-authority.types';
import { TEST_TARGET } from './testing/release-authority.fixtures';

/**
 * ADR-007 section 6 (D10-9): the cohort-free PUBLICATION baseline of one
 * deployment target. Pure builder tests, inside backend/ (the generator-backed
 * flow is the repository-contract test of the same name).
 */
const proof: PrePrincipalResponseProof = {
  kind: PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND,
  artifact_manifest_digest: 'sha256:artifact',
  catalogue_digest: 'sha256:catalogue',
  backend_digest: 'sha256:backend',
  observations: ['login refuses before a principal exists'],
  evidence_digest: 'sha256:evidence',
};
const input = (
  over: Partial<PracticeBaselineInput> = {},
): PracticeBaselineInput => ({
  target: TEST_TARGET,
  artifact_manifest_digest: 'sha256:artifact',
  catalogue_digest: 'sha256:catalogue',
  catalogue_ids: ['meta.health.liveness', ...PRE_PRINCIPAL_EXECUTION_IDS],
  proof,
  sequence: 7,
  effective_from: '2026-12-01T00:00:00.000Z',
  effective_to: '2026-12-08T00:00:00.000Z',
  ...over,
});
const targetKey = deploymentTargetKey(TEST_TARGET);

describe('practiceBaselineBody', () => {
  const body = practiceBaselineBody(input());

  it('enables exactly the pre-principal operations, for no cohort, under the target as publication scope', () => {
    expect(body.schema).toBe(PROFILE_MANIFEST_SCHEMA);
    expect(body.enabled_operations).toEqual([...PRE_PRINCIPAL_EXECUTION_IDS]);
    expect(body.cohort).toBeNull();
    expect(body.scope).toEqual({
      kind: 'PUBLICATION',
      publication_id: targetKey,
    });
    expect(body.target).toEqual(TEST_TARGET);
    expect(body.predecessor_digest).toBeNull();
    expect(body.dependencies).toEqual({});
  });

  it('names its sequence in the manifest and recovery ids and carries the window', () => {
    expect(body.profile_manifest_id).toBe('practice-baseline-7');
    expect(body.recovery_id).toBe('practice-recovery-7');
    expect(body.sequence).toBe(7);
    expect(body.effective_from).toBe('2026-12-01T00:00:00.000Z');
    expect(body.effective_to).toBe('2026-12-08T00:00:00.000Z');
    expect(body.compatibility.effective_from).toBe(body.effective_from);
    expect(body.compatibility.effective_to).toBe(body.effective_to);
  });

  it('binds every enabled operation to the one response proof and the BFF session channel only', () => {
    expect(body.evidence_digests).toEqual(['sha256:evidence']);
    expect(body.evidence_bindings).toEqual(
      PRE_PRINCIPAL_EXECUTION_IDS.map((op) => ({
        catalogue_operation_id: op,
        requirement_id: PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
        acceptance_id: PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
        evidence_digest: 'sha256:evidence',
      })),
    );
    expect(body.compatibility.coexistence_evidence_digest).toBe(
      'sha256:evidence',
    );
    expect(Object.keys(body.credential_channels).sort()).toEqual(
      [...PRE_PRINCIPAL_EXECUTION_IDS].sort(),
    );
    for (const op of PRE_PRINCIPAL_EXECUTION_IDS) {
      expect(body.credential_channels[op]).toEqual(['BFF_SESSION']);
    }
  });

  it('gives each operation its own stream bound object and one response limit', () => {
    const bounds = PRE_PRINCIPAL_EXECUTION_IDS.map(
      (op) => body.stream_bounds[op],
    );
    expect(bounds).toEqual(
      bounds.map(() => ({ max_bytes: 1_048_576, chunk_bytes: 65_536 })),
    );
    expect(new Set(bounds).size).toBe(bounds.length);
    expect(body.policy_limits).toEqual({ max_response_bytes: 1_048_576 });
    expect(body.surface_channel).toEqual({
      surface: 'PORTAL',
      channel: 'web-production',
    });
    expect(body.abort_signals).toEqual(['error_rate_5xx']);
  });
});

describe('practiceBaselineContract', () => {
  it('projects the same scope, channels, bindings and compatibility as the body', () => {
    const body = practiceBaselineBody(input());
    const contract = practiceBaselineContract(input());
    expect(contract.artifact_manifest_digest).toBe('sha256:artifact');
    expect(contract.catalogue_digest).toBe('sha256:catalogue');
    expect(contract.scope).toEqual(body.scope);
    expect(contract.surface_channel).toEqual(body.surface_channel);
    expect(contract.credential_channels).toEqual(body.credential_channels);
    expect(contract.bindings).toEqual(body.evidence_bindings);
    expect(contract.compatibility).toEqual(body.compatibility);
    expect(contract.policy_limits).toEqual(body.policy_limits);
    expect(contract.pre_principal_response_proof).toBe(proof);
  });

  it('scopes only the pre-principal operations and lists every catalogue id with no dependency', () => {
    const contract = practiceBaselineContract(input());
    expect(contract.operation_scope_kinds).toEqual(
      Object.fromEntries(
        PRE_PRINCIPAL_EXECUTION_IDS.map((op) => [op, 'PUBLICATION']),
      ),
    );
    expect(contract.operation_dependencies).toEqual(
      Object.fromEntries(
        ['meta.health.liveness', ...PRE_PRINCIPAL_EXECUTION_IDS].map((op) => [
          op,
          [],
        ]),
      ),
    );
  });

  it('uses the baseline window for the evidence unless a reviewed window is given', () => {
    expect(practiceBaselineContract(input()).evidence).toEqual({
      'sha256:evidence': {
        effective_from: '2026-12-01T00:00:00.000Z',
        effective_to: '2026-12-08T00:00:00.000Z',
      },
    });
    const reviewed = {
      effective_from: '2026-12-02T00:00:00.000Z',
      effective_to: '2026-12-03T00:00:00.000Z',
    };
    expect(
      practiceBaselineContract(input({ evidence_window: reviewed })).evidence,
    ).toEqual({ 'sha256:evidence': reviewed });
  });
});
