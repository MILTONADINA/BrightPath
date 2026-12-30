/**
 * FR-003 (BP-JOURNEY-RESEARCH-001 / -AC-001) through the repository evidence
 * runner: a journey study must hold consent-safe, de-identified observations
 * and recorded failures, and contradictory evidence must change the reviewed
 * specification before any UI behaviour. Fixtures are in-memory test data.
 */
import { checkEvidenceFiles, type EvidenceFile } from './evidence-records.cli';

const completeStudy = () => ({
  journey: 'GUARDIAN',
  consent_ref: 'consent protocol C-1 (held outside the repository)',
  observations: [
    {
      id: 'o1',
      participant_ref: 'G-12',
      text: 'fixture: could not find the fee balance, recovered from the home screen',
      contradicts_specification: true,
      spec_change_ref: 'SPEC-CHANGE-1',
      ui_change: { ref: 'UI-1', changed_at: '2026-10-05' },
    },
  ],
  failures: [
    {
      observation_id: 'o1',
      description: 'fixture: balance not found',
      recovered: true,
    },
  ],
  triggered_spec_changes: [
    {
      ref: 'SPEC-CHANGE-1',
      kind: 'ACCEPTANCE_CRITERION',
      reviewed_at: '2026-10-02',
    },
  ],
});

const file = (
  record: unknown,
  extra: Record<string, unknown> = {},
): EvidenceFile => ({
  relPath: 'docs/product/country-evidence/journeys/fixture-journey.json',
  bytes: Buffer.from(
    JSON.stringify({
      schema: 'bp.country-evidence.v1',
      kind: 'JOURNEY_STUDY',
      id: 'fixture-journey',
      evidential: true,
      status: 'EVIDENCED',
      record,
      ...extra,
    }),
  ),
});

const NOT_EVIDENTIAL = {
  evidential: false,
  status: 'PROPOSAL',
  non_evidential_notice: 'x',
};
const rules = (record: unknown, extra?: Record<string, unknown>) =>
  checkEvidenceFiles([file(record, extra)]).failures.map((f) => f.rule);

describe('FR-003 journey studies through the evidence runner', () => {
  it('accepts a consent-safe study whose UI change followed the reviewed spec change', () => {
    expect(rules(completeStudy())).toEqual([]);
  });

  it('fails a study without consent-safe observations or recorded failures', () => {
    const failing = rules({
      ...completeStudy(),
      consent_ref: '',
      observations: [],
      failures: undefined,
    });
    expect(failing).toEqual(
      expect.arrayContaining([
        'JOURNEY_STUDY.CONSENT_REF_MISSING',
        'JOURNEY_STUDY.OBSERVATIONS_MISSING',
        'JOURNEY_STUDY.FAILURES_NOT_RECORDED',
      ]),
    );
  });

  it('fails a UI change dated before the specification change was reviewed', () => {
    const study = completeStudy();
    study.observations[0].ui_change = { ref: 'UI-1', changed_at: '2026-10-01' };
    expect(rules(study)).toContain(
      'JOURNEY_STUDY.UI_CHANGE_BEFORE_SPEC_CHANGE',
    );
  });

  it('fails a contradiction that triggered no specification change', () => {
    const study = completeStudy();
    study.observations[0] = {
      ...study.observations[0],
      spec_change_ref: null as unknown as string,
      ui_change: null as unknown as { ref: string; changed_at: string },
    };
    expect(rules(study)).toContain(
      'JOURNEY_STUDY.CONTRADICTION_WITHOUT_SPEC_CHANGE',
    );
  });

  it('keeps identifying data fatal even in a non-evidential example', () => {
    const study = completeStudy();
    const failing = rules(
      {
        ...study,
        observations: [
          {
            ...study.observations[0],
            participant_ref: 'Grace',
            name: 'x',
            text: 'Mrs Achieng said so',
          },
        ],
      },
      NOT_EVIDENTIAL,
    );
    expect(failing).toEqual(
      expect.arrayContaining([
        'JOURNEY_STUDY.PARTICIPANT_NOT_PSEUDONYMOUS',
        'JOURNEY_STUDY.IDENTIFYING_FIELD_PRESENT',
        'JOURNEY_STUDY.NAME_SHAPED_VALUE',
      ]),
    );
  });
});
