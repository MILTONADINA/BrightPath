import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import {
  InstitutionRulesLeafDto,
  InstitutionRulesListQueryDto,
  InstitutionRulesVersionWriteDto,
  DECIMAL_STRING,
} from './institution-rules-common.dto';
import {
  InstitutionRulesAttachmentDto,
  InstitutionRulesCreditDto,
  InstitutionRulesCurriculumVersionDto,
  InstitutionRulesDurationDto,
  InstitutionRulesGradeBandDto,
  InstitutionRulesGradingDto,
  InstitutionRulesPracticalDto,
} from './institution-rules-curriculum.dto';
import {
  InstitutionRulesCertificationVersionDto,
  InstitutionRulesCompetencyDto,
  InstitutionRulesCompositionComponentDto,
  InstitutionRulesCompositionRuleDto,
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesResultTermDto,
  InstitutionRulesVocabularyVersionDto,
} from './institution-rules-tvet.dto';

const U1 = '8bf0ba5b-dc3d-4a7b-8f4a-0a1b2c3d4e5f';
const U2 = '11111111-1111-4111-8111-111111111111';

type Ctor<T> = new () => T;
async function errs<T extends object>(
  cls: Ctor<T>,
  plain: object,
): Promise<string[]> {
  const out: ValidationError[] = await validate(plainToInstance(cls, plain));
  const flat = (e: ValidationError, p: string): string[] =>
    e.children?.length
      ? e.children.flatMap((c) => flat(c, `${p}${e.property}.`))
      : [`${p}${e.property}`];
  return out.flatMap((e) => flat(e, '')).sort();
}

const write = {
  organization_id: U1,
  intent_id: U2,
  base_version_no: 0,
  source_document_ref: 'doc-1',
};

describe('institution-rules common DTOs', () => {
  it('requires a UUID organization_id', async () => {
    expect(await errs(InstitutionRulesLeafDto, {})).toEqual([
      'organization_id',
    ]);
    expect(
      await errs(InstitutionRulesLeafDto, { organization_id: 'nope' }),
    ).toEqual(['organization_id']);
    expect(
      await errs(InstitutionRulesLeafDto, { organization_id: U1 }),
    ).toEqual([]);
  });

  it('coerces and bounds the list query', async () => {
    const ok = plainToInstance(InstitutionRulesListQueryDto, {
      organization_id: U1,
      limit: '25',
      cursor: 'ab-12',
    });
    expect(ok.limit).toBe(25);
    expect(await validate(ok)).toHaveLength(0);
    expect(
      await errs(InstitutionRulesListQueryDto, {
        organization_id: U1,
        limit: 0,
      }),
    ).toEqual(['limit']);
    expect(
      await errs(InstitutionRulesListQueryDto, {
        organization_id: U1,
        limit: 101,
      }),
    ).toEqual(['limit']);
    expect(
      await errs(InstitutionRulesListQueryDto, {
        organization_id: U1,
        cursor: 'zz!',
      }),
    ).toEqual(['cursor']);
    expect(
      await errs(InstitutionRulesListQueryDto, {
        organization_id: U1,
        cursor: 'x'.repeat(65),
      }),
    ).toContain('cursor');
  });

  it('validates the shared version write body', async () => {
    expect(await errs(InstitutionRulesVersionWriteDto, write)).toEqual([]);
    expect(
      await errs(InstitutionRulesVersionWriteDto, { organization_id: U1 }),
    ).toEqual(['base_version_no', 'intent_id', 'source_document_ref']);
    expect(
      await errs(InstitutionRulesVersionWriteDto, {
        ...write,
        base_version_no: -1,
      }),
    ).toEqual(['base_version_no']);
    expect(
      await errs(InstitutionRulesVersionWriteDto, {
        ...write,
        source_document_ref: 'x'.repeat(501),
      }),
    ).toEqual(['source_document_ref']);
  });

  it('DECIMAL_STRING accepts exact decimals only', () => {
    for (const ok of ['1', '12.5', '123456789', '0.1234'])
      expect(DECIMAL_STRING.test(ok)).toBe(true);
    for (const bad of ['1.23456', '1234567890', '-1', '1e3', '.5', ''])
      expect(DECIMAL_STRING.test(bad)).toBe(false);
  });
});

describe('curriculum DTOs', () => {
  it('duration value/unit', async () => {
    expect(await errs(InstitutionRulesDurationDto, {})).toEqual([]);
    expect(
      await errs(InstitutionRulesDurationDto, { value: '1.5', unit: 'weeks' }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesDurationDto, {
        value: 'x',
        unit: 'fortnights',
      }),
    ).toEqual(['unit', 'value']);
  });

  it('credit fields', async () => {
    expect(
      await errs(InstitutionRulesCreditDto, {
        system: 'ECTS',
        total_required: '120',
        unit_label: 'cr',
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesCreditDto, {
        system: '',
        total_required: '1.23456',
        unit_label: 'x'.repeat(61),
      }),
    ).toEqual(['system', 'total_required', 'unit_label']);
  });

  it('grade band and grading', async () => {
    const band = { label: 'A', minimum: '70', maximum: '100', passing: true };
    expect(await errs(InstitutionRulesGradeBandDto, band)).toEqual([]);
    expect(
      await errs(InstitutionRulesGradeBandDto, {
        label: '',
        minimum: 'a',
        maximum: '1',
        passing: 'yes',
      }),
    ).toEqual(['label', 'minimum', 'passing']);
    expect(
      await errs(InstitutionRulesGradingDto, {
        scale_name: 'S',
        bands: [band],
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesGradingDto, {
        bands: [{ ...band, passing: 1 }],
      }),
    ).toEqual(['bands.0.passing']);
    expect(
      await errs(InstitutionRulesGradingDto, { bands: Array(51).fill(band) }),
    ).toEqual(['bands']);
    expect(await errs(InstitutionRulesGradingDto, { bands: 'x' })).toContain(
      'bands',
    );
  });

  it('practical and attachment bounds', async () => {
    expect(
      await errs(InstitutionRulesPracticalDto, {
        required: true,
        minimum_hours: 100_000,
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesPracticalDto, {
        required: 'y',
        minimum_hours: 0,
      }),
    ).toEqual(['minimum_hours', 'required']);
    expect(
      await errs(InstitutionRulesPracticalDto, { minimum_hours: 100_001 }),
    ).toEqual(['minimum_hours']);
    expect(
      await errs(InstitutionRulesPracticalDto, { minimum_hours: 1.5 }),
    ).toEqual(['minimum_hours']);
    expect(
      await errs(InstitutionRulesAttachmentDto, {
        required: false,
        minimum_weeks: 520,
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesAttachmentDto, { minimum_weeks: 521 }),
    ).toEqual(['minimum_weeks']);
    expect(
      await errs(InstitutionRulesAttachmentDto, { required: 'n' }),
    ).toEqual(['required']);
  });

  it('curriculum version nests every element and surfaces inner errors', async () => {
    expect(await errs(InstitutionRulesCurriculumVersionDto, write)).toEqual([]);
    const full = {
      ...write,
      duration: { value: '2', unit: 'years' },
      credit: { system: 'ECTS' },
      grading: { scale_name: 'S', bands: [] },
      practical: { required: true },
      attachment: { required: false },
    };
    expect(await errs(InstitutionRulesCurriculumVersionDto, full)).toEqual([]);
    expect(
      await errs(InstitutionRulesCurriculumVersionDto, {
        ...write,
        duration: { unit: 'bad' },
        credit: { system: '' },
        grading: { bands: [{}] },
        practical: { minimum_hours: 0 },
        attachment: { minimum_weeks: 0 },
      }),
    ).toEqual([
      'attachment.minimum_weeks',
      'credit.system',
      'duration.unit',
      'grading.bands.0.label',
      'grading.bands.0.maximum',
      'grading.bands.0.minimum',
      'grading.bands.0.passing',
      'practical.minimum_hours',
    ]);
  });
});

describe('TVET DTOs', () => {
  const comp = { code: 'C1', title: 'T', status: 'active' };
  it('competency and result term', async () => {
    expect(await errs(InstitutionRulesCompetencyDto, comp)).toEqual([]);
    expect(
      await errs(InstitutionRulesCompetencyDto, {
        code: '',
        title: 'x'.repeat(301),
        status: 'gone',
      }),
    ).toEqual(['code', 'status', 'title']);
    expect(
      await errs(InstitutionRulesResultTermDto, { term: 'P', label: 'Pass' }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesResultTermDto, { term: '', label: '' }),
    ).toEqual(['label', 'term']);
  });

  it('vocabulary version requires non-empty competency and term lists', async () => {
    const ok = {
      ...write,
      accreditor_name: 'Acc',
      competencies: [comp],
      result_terms: [{ term: 'P', label: 'Pass' }],
    };
    expect(await errs(InstitutionRulesVocabularyVersionDto, ok)).toEqual([]);
    expect(
      await errs(InstitutionRulesVocabularyVersionDto, {
        ...ok,
        competencies: [],
        result_terms: [],
      }),
    ).toEqual(['competencies', 'result_terms']);
    expect(
      await errs(InstitutionRulesVocabularyVersionDto, {
        ...ok,
        accreditor_name: '',
        competencies: [{ ...comp, code: '' }],
      }),
    ).toEqual(['accreditor_name', 'competencies.0.code']);
    expect(
      await errs(InstitutionRulesVocabularyVersionDto, {
        ...ok,
        result_terms: Array(51).fill(ok.result_terms[0]),
      }),
    ).toEqual(['result_terms']);
  });

  it('regulator version validates country and strict date', async () => {
    const ok = {
      ...write,
      regulator_name: 'R',
      jurisdiction_country: 'KE',
      effective_from: '2026-01-31',
    };
    expect(await errs(InstitutionRulesRegulatorVersionDto, ok)).toEqual([]);
    expect(
      await errs(InstitutionRulesRegulatorVersionDto, {
        ...ok,
        jurisdiction_country: 'ke',
      }),
    ).toEqual(['jurisdiction_country']);
    expect(
      await errs(InstitutionRulesRegulatorVersionDto, {
        ...ok,
        effective_from: '2026-02-30',
      }),
    ).toEqual(['effective_from']);
    expect(
      await errs(InstitutionRulesRegulatorVersionDto, {
        ...ok,
        regulator_name: '',
      }),
    ).toEqual(['regulator_name']);
  });

  it('composition component and rule', async () => {
    expect(
      await errs(InstitutionRulesCompositionComponentDto, {
        evidence: 'theory',
        satisfying_terms: ['P'],
        minimum_score: '40',
        maximum_score: '100',
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesCompositionComponentDto, {
        evidence: 'oral',
        satisfying_terms: [''],
        minimum_score: 'x',
        maximum_score: 'y',
      }),
    ).toEqual([
      'evidence',
      'maximum_score',
      'minimum_score',
      'satisfying_terms',
    ]);
    expect(
      await errs(InstitutionRulesCompositionComponentDto, {
        evidence: 'practical',
        satisfying_terms: Array(51).fill('a'),
      }),
    ).toEqual(['satisfying_terms']);
    const rule = {
      operator: 'all_of',
      components: [{ evidence: 'theory' }, { evidence: 'practical' }],
      award_term: 'A',
      not_awarded_term: 'N',
    };
    expect(await errs(InstitutionRulesCompositionRuleDto, rule)).toEqual([]);
    expect(
      await errs(InstitutionRulesCompositionRuleDto, {
        ...rule,
        operator: 'none',
        components: [],
      }),
    ).toEqual(['components', 'operator']);
    expect(
      await errs(InstitutionRulesCompositionRuleDto, {
        ...rule,
        components: Array(3).fill({ evidence: 'theory' }),
      }),
    ).toEqual(['components']);
    expect(
      await errs(InstitutionRulesCompositionRuleDto, {
        ...rule,
        award_term: '',
        not_awarded_term: '',
      }),
    ).toEqual(['award_term', 'not_awarded_term']);
  });

  it('certification version: optional uuids and nested rule', async () => {
    expect(await errs(InstitutionRulesCertificationVersionDto, write)).toEqual(
      [],
    );
    const rule = {
      operator: 'any_of',
      components: [{ evidence: 'theory' }],
      award_term: 'A',
      not_awarded_term: 'N',
    };
    expect(
      await errs(InstitutionRulesCertificationVersionDto, {
        ...write,
        regulator_authority_version_id: U1,
        accreditor_vocabulary_version_id: U2,
        composition_rule: rule,
      }),
    ).toEqual([]);
    expect(
      await errs(InstitutionRulesCertificationVersionDto, {
        ...write,
        regulator_authority_version_id: 'x',
        accreditor_vocabulary_version_id: 'y',
        composition_rule: { ...rule, award_term: '' },
      }),
    ).toEqual([
      'accreditor_vocabulary_version_id',
      'composition_rule.award_term',
      'regulator_authority_version_id',
    ]);
  });
});
