import {
  TERTIARY_EXAM_ADVERSE_SUITE,
  describeTertiaryExamRelations,
  reviewTertiaryExamSchemaScope,
  tertiaryExamActivationReview,
} from './tertiary-examination.helper';

const SCHEMA = `
model students {
  id String @id
}

model university_exam_slots {
  id              String @id
  tenant_id       String
  organization_id String
  // a comment line is ignored
  period_id       String
  intent_id       String
  policy_version  Int

  @@unique([tenant_id, organization_id, period_id])
  @@index([tenant_id])
}

model university_exam_attempts {
  id        String @id
  tenant_id String
  slot_id   String
  @@unique([])
}
`;

describe('tertiary examination schema review (FR-002)', () => {
  it('describes only feature relations, sorted, with scope-carrying references', () => {
    const rels = describeTertiaryExamRelations(SCHEMA);
    expect(rels.map((r) => r.relation)).toEqual([
      'university_exam_attempts',
      'university_exam_slots',
    ]);
    const slots = rels[1];
    expect(slots.columns).toEqual([
      'id',
      'tenant_id',
      'organization_id',
      'period_id',
      'intent_id',
      'policy_version',
    ]);
    expect(slots.references).toEqual([
      {
        columns: ['tenant_id', 'organization_id', 'period_id'],
        target: 'period',
      },
    ]);
    expect(slots.uniques).toEqual([
      ['tenant_id', 'organization_id', 'period_id'],
    ]);
    expect(slots.versionColumn).toBe('policy_version');

    const attempts = rels[0];
    expect(attempts.references).toEqual([
      { columns: ['tenant_id', 'slot_id'], target: 'slot' },
    ]);
    expect(attempts.uniques).toEqual([[]]);
    expect(attempts.versionColumn).toBeNull();
  });

  it('flags a tenant-only relation as missing leaf-school scope', () => {
    const review = reviewTertiaryExamSchemaScope(SCHEMA);
    expect(review.safe).toBe(false);
    expect(review.violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          relation: 'university_exam_attempts',
          kind: 'MISSING_LEAF_SCHOOL_SCOPE',
        }),
      ]),
    );
  });

  it('denies a schema that declares no feature relation', () => {
    expect(
      describeTertiaryExamRelations('model x {\n  id String\n}\n'),
    ).toEqual([]);
    expect(reviewTertiaryExamSchemaScope('')).toMatchObject({
      safe: false,
      violations: [expect.objectContaining({ kind: 'NO_RELATIONS_DECLARED' })],
    });
  });

  it('keeps activation denied while any adverse case is blocked', () => {
    expect(
      TERTIARY_EXAM_ADVERSE_SUITE.some((c) => c.status === 'blocked'),
    ).toBe(true);
    expect(tertiaryExamActivationReview()).toEqual(
      tertiaryExamActivationReview(TERTIARY_EXAM_ADVERSE_SUITE),
    );
    expect(tertiaryExamActivationReview()).toMatchObject({
      complete: false,
      activation_allowed: false,
      blocked: expect.arrayContaining([
        'applicant_identity_duplicate_or_swap',
        'offer_expired_or_corrected',
      ]),
    });
  });
});
