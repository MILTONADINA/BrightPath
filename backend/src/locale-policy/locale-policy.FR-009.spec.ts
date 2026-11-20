import { HttpStatus } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  admitVariantForInstitution,
  type SchemaVariant,
} from '../common/graph-locale-policy-policy-helper';
import { variantsForInstitution } from '../settings/locale-policy.helper';
import {
  actorInSchool,
  levelBody,
  mockPrisma,
  VARIANT,
  withSchoolAndVariant,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRefusalException } from './locale-policy-request';

/**
 * FR-009 (BP-CAND-0351): no curriculum, examination body, calendar or country is
 * a universal default. A variant applies only when explicitly admitted for the
 * school's institution type; otherwise it is "unavailable pending its own
 * schema and acceptance" (422).
 */
const variant = (over: Partial<SchemaVariant> = {}): SchemaVariant => ({
  id: VARIANT,
  kind: 'curriculum',
  institution_types: ['primary_school'],
  admitted_by_decision: 'LB-07-ACADEMIC',
  status: 'admitted',
  ...over,
});

describe('FR-009 explicitly selected, independently admitted variants', () => {
  it('[BP-CAND-0351 FR-009] admits a variant only for its own institution type and only with a decision', () => {
    expect(admitVariantForInstitution(variant(), 'primary_school').ok).toBe(
      true,
    );
    expect(admitVariantForInstitution(variant(), 'tvet')).toEqual({
      ok: false,
      refusal: 'INSTITUTION_TYPE_MISMATCH',
    });
    expect(
      admitVariantForInstitution(
        variant({ admitted_by_decision: null }),
        'primary_school',
      ),
    ).toEqual({
      ok: false,
      refusal: 'VARIANT_UNAVAILABLE',
    });
    expect(
      admitVariantForInstitution(
        variant({ status: 'unavailable' }),
        'primary_school',
      ).ok,
    ).toBe(false);
    expect(admitVariantForInstitution(null, 'primary_school')).toEqual({
      ok: false,
      refusal: 'VARIANT_UNAVAILABLE',
    });
  });

  it('[BP-CAND-0351 FR-009] answers 422 "unavailable pending its own schema" for an unadmitted fixture', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.institution_schema_variants.findUnique.mockResolvedValue({
      id: VARIANT,
      kind: 'curriculum',
      institution_types: ['primary_school'],
      status: 'unavailable',
      admitted_by_decision: null,
    });
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const error = await service
      .create(actorInSchool(), levelBody())
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LocalePolicyRefusalException);
    expect((error as LocalePolicyRefusalException).getStatus()).toBe(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect((error as LocalePolicyRefusalException).getResponse()).toEqual({
      code: 'LOCALE.VARIANT_UNAVAILABLE',
      message:
        'This variant is unavailable pending its own schema and acceptance.',
      details: null,
    });
    expect(db.academic_level_structures.create).not.toHaveBeenCalled();
  });

  it('[BP-CAND-0351 FR-009] lists only variants catalogued for the institution type, marking unadmitted ones unavailable', async () => {
    const db = mockPrisma();
    db.institution_schema_variants.findMany.mockResolvedValue([
      {
        id: 'a',
        kind: 'curriculum',
        code: 'OWN',
        name: 'Own',
        version: '1',
        status: 'admitted',
        admitted_by_decision: 'D-1',
      },
      {
        id: 'b',
        kind: 'curriculum',
        code: 'KCSE',
        name: 'KCSE',
        version: '1',
        status: 'unavailable',
        admitted_by_decision: null,
      },
    ]);
    const result = await variantsForInstitution(db as never, 'primary_school');
    expect(db.institution_schema_variants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { institution_types: { has: 'primary_school' } },
        take: 101,
      }),
    );
    expect(result.variants.map((v) => v.availability)).toEqual([
      'available',
      'unavailable_pending_schema',
    ]);
    expect(result.truncated).toBe(false);
  });
});
