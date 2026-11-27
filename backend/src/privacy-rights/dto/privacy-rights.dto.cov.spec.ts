import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PrivacyApplyRestrictionDto,
  PrivacyListRestrictionsQueryDto,
} from './privacy-restriction.dto';
import { PrivacyListRightsCasesQueryDto } from './privacy-rights-case.dto';
import { PrivacyDecideRightsCaseDto } from './privacy-rights-decision.dto';
import { PrivacyPrepareRightsExportDto } from './privacy-rights-export.dto';
import { PrivacyAppendCorrectionDto } from './privacy-rights-fulfilment.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('privacy rights DTO transforms', () => {
  it('coerces restriction list flags and nested exceptions', async () => {
    const query = plainToInstance(PrivacyListRestrictionsQueryDto, {
      limit: '5',
      active_only: 'true',
    });
    expect(query.limit).toBe(5);
    expect(query.active_only).toBe(true);
    const off = plainToInstance(PrivacyListRestrictionsQueryDto, {
      active_only: 'false',
    });
    expect(off.active_only).toBe(false);
    const apply = plainToInstance(PrivacyApplyRestrictionDto, {
      intent_id: UUID,
      subject_ref: UUID,
      data_classes: ['name'],
      reason: 'because',
      exceptions: [{ kind: 'SAFETY', ref: 'ref-1', operation: 'read' }],
    });
    expect(apply.exceptions?.[0].kind).toBe('SAFETY');
    expect(await validate(query)).toEqual([]);
  });

  it('coerces case, decision, export and fulfilment nested objects', () => {
    const cases = plainToInstance(PrivacyListRightsCasesQueryDto, {
      limit: '8',
    });
    expect(cases.limit).toBe(8);
    const decision = plainToInstance(PrivacyDecideRightsCaseDto, {
      expected_version: 1,
      decision: 'GRANTED',
      reason: 'because',
      holds: [{ store: 'DATABASE', basis_ref: 'basis-1' }],
    });
    expect(decision.holds?.[0].store).toBe('DATABASE');
    const exp = plainToInstance(PrivacyPrepareRightsExportDto, {
      intent_id: UUID,
      appeal_path: 'write to the school',
      withholdings: [
        { source: 'profile', field: 'name', basis_ref: 'basis-1' },
      ],
    });
    expect(exp.withholdings?.[0].field).toBe('name');
    const correction = plainToInstance(PrivacyAppendCorrectionDto, {
      intent_id: UUID,
      fact_domain: 'IDENTITY',
      superseded_fact_ref: 'old-1',
      new_fact_ref: 'new-1',
      reason: 'because',
      propagation: [{ target: 'cache', state: 'PENDING' }],
    });
    expect(correction.propagation?.[0].state).toBe('PENDING');
  });
});
