import { ConductGateError } from './conduct-errors';
import { buildDecisionSupportProposal } from './conduct-no-automation.policy';
import { ConductDecisionSupportService } from './conduct-decision-support.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/**
 * FR-016 (BP-BLUEPRINT-0745-001) bias screen: a decision-support proposal is
 * refused when any source names a protected or proxy attribute the spec names
 * (disability and safeguarding context, FR-016; counseling, health and
 * transport data and a dangerousness label, FR-021), and every proposal that
 * is built carries the evaluation that was run on its sources.
 *
 * This is the pure source screen only. It is not a statistical (outcome
 * disparity) evaluation and it does not make the proposal contestable.
 */
describe('FR-016 decision-support protected-source bias screen', () => {
  it.each([
    'disability_status',
    'safeguarding_flag',
    'counseling_notes',
    'health_condition',
    'transport_route',
    'Disability_Accommodation',
    'student_health',
    'disabilityStatus',
    'health-condition',
    'counselling_notes',
    'transport.route',
  ])(
    'refuses a proposal whose source %s is a protected or proxy attribute',
    (field) => {
      let refusal: unknown;
      try {
        buildDecisionSupportProposal({
          explanation: 'Repeat incident type',
          sourceFields: ['incident_type', field],
        });
      } catch (error) {
        refusal = error;
      }
      expect(refusal).toBeInstanceOf(ConductGateError);
      expect((refusal as ConductGateError).code).toBe(
        'PROTECTED_SOURCE_DENIED',
      );
      // The coded message never echoes the offending field.
      expect((refusal as ConductGateError).message).not.toContain(field);
    },
  );

  it('does not treat a word that merely contains a category as that category', () => {
    const proposal = buildDecisionSupportProposal({
      explanation: 'Unhealthy is not health',
      sourceFields: ['incident_type', 'unhealthy_snack_count'],
    });
    expect(proposal.biasEvaluation.passed).toBe(true);
  });

  it('returns the evaluation that was run with every proposal it builds', () => {
    const proposal = buildDecisionSupportProposal({
      explanation: 'Severe category with prior allegations',
      sourceFields: ['severity_category', 'prior_allegation_count'],
      severityCategory: 'severe_violence',
      priorAllegationCount: 2,
      modelRecommendation: { effect: 'expel', score: 0.97 },
    });
    expect(proposal.biasEvaluation).toEqual({
      method: 'protected_source_screen',
      screenedSources: ['severity_category', 'prior_allegation_count'],
      excludedCategories: [
        'disability',
        'safeguarding',
        'counseling',
        'health',
        'transport',
      ],
      passed: true,
    });
    expect(proposal.decides).toBe(false);
  });

  it('the decision-support service returns the evaluation with the proposal', async () => {
    const service = new ConductDecisionSupportService(conductWorld().client());
    const proposal = await service.propose(TENANT, ACTOR, INCIDENT, {
      explanation: 'Two earlier allegations of the same type this term',
      source_fields: ['prior_allegation_count', 'incident_type'],
    });
    expect(proposal.biasEvaluation).toMatchObject({
      method: 'protected_source_screen',
      screenedSources: ['prior_allegation_count', 'incident_type'],
      passed: true,
    });
  });
});
