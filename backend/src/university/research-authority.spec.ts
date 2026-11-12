// BPB-RESEARCH-SUPERVISION FR-001 / FR-002 / US-77.1 - authority separation behaviour.
import {
  evaluateResearchAction,
  isGrantCurrent,
  isResearchFamilyActive,
  RESEARCH_FAMILY_CANDIDATES,
  type ResearchAuthorityGrant,
} from './research-authority.helper';

const NOW = Date.parse('2026-11-10T08:00:00Z');
const PROJECT = 'project-1';

const grant = (
  kind: ResearchAuthorityGrant['kind'],
  overrides: Partial<ResearchAuthorityGrant> = {},
): ResearchAuthorityGrant => ({
  kind,
  projectId: PROJECT,
  state: 'active',
  validFrom: Date.parse('2026-11-01T00:00:00Z'),
  validTo: null,
  proposalVersion: 1,
  ...overrides,
});

describe('research supervision authority separation', () => {
  it('FR-002 denies unsafe collection, IP disclosure, supervision, examination and competency award on proposal approval alone', () => {
    const approvedOnly = [grant('proposal')];
    for (const action of [
      'collect_participant_data',
      'disclose_ip',
      'supervise',
      'examine',
      'award_competency',
    ] as const) {
      const verdict = evaluateResearchAction(
        action,
        PROJECT,
        approvedOnly,
        NOW,
      );
      expect(verdict.allowed).toBe(false);
    }
  });

  it('FR-002 names the separate decision still required in the pending state', () => {
    const verdict = evaluateResearchAction(
      'collect_participant_data',
      PROJECT,
      [grant('proposal')],
      NOW,
    );
    expect(verdict).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      missing: ['ethics', 'safety'],
      pendingDecision: 'ethics',
    });
    const competency = evaluateResearchAction(
      'award_competency',
      PROJECT,
      [grant('proposal')],
      NOW,
    );
    expect(competency).toMatchObject({
      allowed: false,
      pendingDecision: 'competency',
    });
  });

  it('US-77.1 allows collection only with its own current ethics and safety grants', () => {
    const grants = [grant('proposal'), grant('ethics'), grant('safety')];
    expect(
      evaluateResearchAction('collect_participant_data', PROJECT, grants, NOW),
    ).toEqual({
      allowed: true,
    });
    // Ethics alone is not enough: the safety authority is a separate kind.
    expect(
      evaluateResearchAction(
        'collect_participant_data',
        PROJECT,
        [grant('ethics')],
        NOW,
      ),
    ).toMatchObject({ allowed: false, missing: ['safety'] });
  });

  it('US-77.1 keeps ethics, examination, competency and employer attestation distinct', () => {
    const ethicsOnly = [grant('ethics'), grant('safety')];
    expect(
      evaluateResearchAction('examine', PROJECT, ethicsOnly, NOW),
    ).toMatchObject({
      allowed: false,
      missing: ['examination'],
    });
    expect(
      evaluateResearchAction('attest_employer', PROJECT, ethicsOnly, NOW),
    ).toMatchObject({
      allowed: false,
      missing: ['employer_attestation'],
    });
  });

  it('FR-001 activates no research family by default and the chapter examples activate nothing', () => {
    expect(RESEARCH_FAMILY_CANDIDATES['BP-RESEARCH-001']).toBe('candidate');
    expect(RESEARCH_FAMILY_CANDIDATES['BP-TVET-COMPETENCY-001']).toBe(
      'candidate',
    );
    expect(isResearchFamilyActive('BP-RESEARCH-001', [])).toBe(false);
    expect(
      isResearchFamilyActive('BP-TVET-COMPETENCY-001', ['BP-RESEARCH-001']),
    ).toBe(false);
    expect(isResearchFamilyActive('BP-RESEARCH-001', ['BP-RESEARCH-001'])).toBe(
      true,
    );
  });

  it('FR-002 denies a suspended, revoked, expired, future or other-project grant', () => {
    const cases: ResearchAuthorityGrant[] = [
      grant('ethics', { state: 'suspended' }),
      grant('ethics', { state: 'revoked' }),
      grant('ethics', { validTo: Date.parse('2026-11-10T07:00:00Z') }),
      grant('ethics', { validFrom: Date.parse('2026-11-11T00:00:00Z') }),
      grant('ethics', { projectId: 'project-2' }),
    ];
    for (const ethics of cases) {
      expect(isGrantCurrent(ethics, PROJECT, NOW)).toBe(false);
      expect(
        evaluateResearchAction(
          'collect_participant_data',
          PROJECT,
          [ethics, grant('safety')],
          NOW,
        ),
      ).toMatchObject({ allowed: false, missing: ['ethics'] });
    }
  });
});
