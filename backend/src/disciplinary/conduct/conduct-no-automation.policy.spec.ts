import {
  assertNoAutomaticEffect,
  buildDecisionSupportProposal,
} from './conduct-no-automation.policy';
import { ConductGateError } from './conduct-errors';

/**
 * FR-016 — no automatic conduct effect; decision support decides nothing.
 * Negative tests assert the ABSENCE of automation, not just the presence of
 * a human path.
 */
describe('FR-016 no automatic conduct effect', () => {
  const severeCategory = 'severe_violence';
  const modelRecommendation = { effect: 'expel', score: 0.97 };

  it('builds a severe-category plus model proposal that decides nothing', () => {
    const proposal = buildDecisionSupportProposal({
      explanation: `Category ${severeCategory} with prior allegations`,
      sourceFields: ['severity_category', 'prior_allegation_count'],
      severityCategory: severeCategory,
      priorAllegationCount: 2,
      modelRecommendation,
    });

    expect(proposal.decides).toBe(false);
    expect(proposal.automatic).toBe(false);
    expect(proposal.recommendedEffect).toBe('expel');
    expect(proposal.visibleTo).toBe('entitled_reviewers');
  });

  it.each([
    'suspend',
    'expel',
    'fine',
    'grade_change',
    'police_notification',
    'external_notification',
    'guilt_finding',
  ])(
    'refuses %s when the category or model is the only initiator',
    (effect) => {
      for (const initiatedBy of [
        'severity_category',
        'history',
        'model',
        'system',
      ] as const) {
        expect(() =>
          assertNoAutomaticEffect({
            effect,
            initiatedBy,
            humanApprovalId: 'approval-1',
          }),
        ).toThrow(ConductGateError);
      }
    },
  );

  it('refuses a human-initiated effect that has no approval reference', () => {
    expect(() =>
      assertNoAutomaticEffect({
        effect: 'suspend',
        initiatedBy: 'human',
        humanApprovalId: '   ',
      }),
    ).toThrow(ConductGateError);
  });

  it('permits only a named human with an approval reference', () => {
    expect(() =>
      assertNoAutomaticEffect({
        effect: 'suspend',
        initiatedBy: 'human',
        humanApprovalId: 'approval-1',
      }),
    ).not.toThrow();
  });

  it('refuses a proposal with no explanation or no named source', () => {
    expect(() =>
      buildDecisionSupportProposal({
        explanation: ' ',
        sourceFields: ['severity_category'],
      }),
    ).toThrow(ConductGateError);
    expect(() =>
      buildDecisionSupportProposal({ explanation: 'why', sourceFields: [] }),
    ).toThrow(ConductGateError);
  });

  it('refuses a dangerousness label as a decision-support source', () => {
    expect(() =>
      buildDecisionSupportProposal({
        explanation: 'label',
        sourceFields: ['dangerousness_label'],
      }),
    ).toThrow(ConductGateError);
  });
});
