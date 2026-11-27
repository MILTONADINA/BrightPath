/**
 * FR-001 (BP-COUNTRY-RESEARCH-001 / BP-COUNTRY-RESEARCH-AC-001) through the
 * repository evidence runner: a generated persona, one urban anecdote or a
 * vendor blog cannot close a claim of continental need, and a research record
 * must state recruitment, setting, device, language and limitations for its
 * actual cohort. Fixtures are in-memory test data, not repository evidence.
 */
import { checkEvidenceFiles, type EvidenceFile } from './evidence-records.cli';

const completeResearch = () => ({
  cohort: {
    label: 'fixture cohort: rural public primary teachers',
    country_codes: ['GH'],
  },
  recruitment:
    'fixture: invited through district education office, no incentive',
  setting: 'fixture: rural public primary schools, intermittent power',
  devices: ['shared low-end Android phone'],
  languages: ['en'],
  method: 'FIELD_OBSERVATION, 45 minute sessions, protocol P-1',
  limitations: ['speaks only for this cohort'],
  conflicts: [],
  approver: 'product owner',
  dated_at: '2026-10-01',
  source_kind: 'FIELD_OBSERVATION',
});

const envelope = (
  record: Record<string, unknown>,
  claim_scope: unknown,
  extra: Record<string, unknown> = {},
) => ({
  schema: 'bp.country-evidence.v1',
  kind: 'RESEARCH_RECORD',
  id: 'fixture-research',
  evidential: true,
  status: 'EVIDENCED',
  claim_scope,
  record,
  ...extra,
});

const file = (body: unknown, name = 'fixture-research'): EvidenceFile => ({
  relPath: `docs/product/country-evidence/research/${name}.json`,
  bytes: Buffer.from(JSON.stringify(body)),
});

const rules = (body: unknown) =>
  checkEvidenceFiles([file(body)]).failures.map((f) => f.rule);

describe('FR-001 research records through the evidence runner', () => {
  it.each(['GENERATED_PERSONA', 'SINGLE_URBAN_ANECDOTE', 'VENDOR_BLOG'])(
    'refuses an evidential %s record offered for a continental claim',
    (source_kind) => {
      const failing = rules(
        envelope(
          { ...completeResearch(), source_kind },
          { scope: 'CONTINENTAL' },
        ),
      );
      expect(failing).toContain(
        'RESEARCH_RECORD.WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM',
      );
    },
  );

  it('refuses a weak source even for a single-country claim (deny by default)', () => {
    expect(
      rules(
        envelope(
          { ...completeResearch(), source_kind: 'VENDOR_BLOG' },
          { scope: 'SINGLE_COUNTRY', country_codes: ['GH'] },
        ),
      ),
    ).toContain('RESEARCH_RECORD.WEAK_SOURCE_NOT_REPRESENTATIVE');
  });

  it('names every missing cohort field', () => {
    const record: Record<string, unknown> = { ...completeResearch() };
    for (const key of [
      'recruitment',
      'setting',
      'devices',
      'languages',
      'limitations',
      'conflicts',
    ]) {
      delete record[key];
    }
    const failing = rules(
      envelope(record, { scope: 'SINGLE_COUNTRY', country_codes: ['GH'] }),
    );
    expect(failing).toEqual(
      expect.arrayContaining([
        'RESEARCH_RECORD.RECRUITMENT_MISSING',
        'RESEARCH_RECORD.SETTING_MISSING',
        'RESEARCH_RECORD.DEVICES_MISSING',
        'RESEARCH_RECORD.LANGUAGES_MISSING',
        'RESEARCH_RECORD.LIMITATIONS_MISSING',
        'RESEARCH_RECORD.CONFLICTS_NOT_DECLARED',
      ]),
    );
  });

  it('accepts a complete record for its own cohort only', () => {
    expect(
      rules(
        envelope(completeResearch(), {
          scope: 'SINGLE_COUNTRY',
          country_codes: ['GH'],
        }),
      ),
    ).toEqual([]);
    expect(
      rules(
        envelope(completeResearch(), {
          scope: 'MULTI_COUNTRY',
          country_codes: ['GH', 'SN'],
        }),
      ),
    ).toContain('RESEARCH_RECORD.COHORT_DOES_NOT_COVER_CLAIMED_COUNTRY');
  });

  it('reports a non-evidential weak example as INFO, never as evidence', () => {
    const result = checkEvidenceFiles([
      file(
        envelope(
          { ...completeResearch(), source_kind: 'VENDOR_BLOG' },
          { scope: 'CONTINENTAL' },
          {
            evidential: false,
            status: 'PROPOSAL',
            non_evidential_notice: 'not evidence',
          },
        ),
      ),
    ]);
    expect(result.failures).toEqual([]);
    expect(result.infos.map((i) => i.rule)).toContain(
      'RESEARCH_RECORD.WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM',
    );
  });

  it('refuses personal-data-shaped values in any record, evidential or not', () => {
    const failing = rules(
      envelope(
        {
          ...completeResearch(),
          recruitment: 'contact the lead at lead@example.org',
        },
        { scope: 'SINGLE_COUNTRY', country_codes: ['GH'] },
        {
          evidential: false,
          status: 'PROPOSAL',
          non_evidential_notice: 'not evidence',
        },
      ),
    );
    expect(failing).toContain('ENVELOPE.EMAIL_SHAPED_VALUE');
  });
});
