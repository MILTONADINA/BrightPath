import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LocalePolicyListQueryDto,
  toPage,
} from './dto/locale-policy-common.dto';
import { LocalePolicyCreateLevelStructureDto } from './dto/locale-policy-level-structure.dto';
import { LocalePolicyOpenRightsCaseDto } from './dto/locale-policy-rights.dto';
import { LocalePolicyCreateSubjectDto } from './dto/locale-policy-subject.dto';
import {
  levelBody,
  SCHOOL,
  VARIANT,
} from './locale-policy-fixtures.spec-helper';

/**
 * FR-002 (BP-GLOBAL-AC-002): every endpoint has a class-validator DTO with
 * bounded lengths and closed vocabularies, unknown fields are refused under the
 * global whitelist/forbidNonWhitelisted pipe, and lists are bounded at 100 with
 * declared completeness.
 */
const OPTIONS = { whitelist: true, forbidNonWhitelisted: true };

async function errors<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  return validate(plainToInstance(cls, body), OPTIONS);
}

describe('FR-002 validated DTOs and bounded lists', () => {
  it('accepts a valid level structure body', async () => {
    expect(
      await errors(LocalePolicyCreateLevelStructureDto, levelBody()),
    ).toHaveLength(0);
  });

  it('refuses an unknown field, an oversized code and an empty level list', async () => {
    expect(
      await errors(
        LocalePolicyCreateLevelStructureDto,
        levelBody({ tenant_id: 'x' }),
      ),
    ).not.toHaveLength(0);
    expect(
      await errors(
        LocalePolicyCreateLevelStructureDto,
        levelBody({
          levels: [{ code: 'X'.repeat(21), name: 'n', ordinal: 1 }],
        }),
      ),
    ).not.toHaveLength(0);
    expect(
      await errors(
        LocalePolicyCreateLevelStructureDto,
        levelBody({ levels: [] }),
      ),
    ).not.toHaveLength(0);
  });

  it('refuses a malformed intent id and a non-ISO effective date', async () => {
    expect(
      await errors(
        LocalePolicyCreateLevelStructureDto,
        levelBody({ intent_id: 'short' }),
      ),
    ).not.toHaveLength(0);
    expect(
      await errors(
        LocalePolicyCreateLevelStructureDto,
        levelBody({ effective_from: '01/01/2027' }),
      ),
    ).not.toHaveLength(0);
  });

  it('closes the rights-intake vocabularies', async () => {
    const body = {
      intent_id: 'intent-rights-0001',
      organization_id: SCHOOL,
      right_kind: 'delete_all',
      requester_kind: 'subject',
      subject_identifier: 'ADM-1',
      channel: 'portal',
    };
    expect(await errors(LocalePolicyOpenRightsCaseDto, body)).not.toHaveLength(
      0,
    );
    expect(
      await errors(LocalePolicyOpenRightsCaseDto, {
        ...body,
        right_kind: 'erasure',
      }),
    ).toHaveLength(0);
  });

  it('bounds subject code and name lengths', async () => {
    const body = {
      intent_id: 'intent-subject-01',
      organization_id: SCHOOL,
      code: 'C'.repeat(51),
      name: 'Mathematics',
      curriculum_version: '2027',
      schema_variant_id: VARIANT,
      effective_from: '2027-01-01',
    };
    expect(await errors(LocalePolicyCreateSubjectDto, body)).not.toHaveLength(
      0,
    );
    expect(
      await errors(LocalePolicyCreateSubjectDto, { ...body, code: 'MATH' }),
    ).toHaveLength(0);
  });

  it('caps list limit at 100', async () => {
    expect(
      await errors(LocalePolicyListQueryDto, {
        organization_id: SCHOOL,
        limit: '101',
      }),
    ).not.toHaveLength(0);
    expect(
      await errors(LocalePolicyListQueryDto, {
        organization_id: SCHOOL,
        limit: '100',
      }),
    ).toHaveLength(0);
  });

  it('declares completeness and the next cursor', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(toPage(rows, 2)).toEqual({
      data: [{ id: 'a' }, { id: 'b' }],
      meta: { nextCursor: 'b', complete: false },
    });
    expect(toPage(rows, 3)).toEqual({
      data: rows,
      meta: { nextCursor: null, complete: true },
    });
  });
});
