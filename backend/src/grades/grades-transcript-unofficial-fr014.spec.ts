// FR-014 / BR-05 (BP-BLUEPRINT-0586-001): the legacy on-the-fly transcript
// (GET /grades/transcript/:studentId) is labelled unofficial and interim with an
// explicit as-of boundary, and never presents a seal or issuance reference.
import { GradesTranscriptService } from './grades-transcript.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import {
  LEGACY_TRANSCRIPT_INCLUSION_RULE,
  OFFICIAL_ARTIFACT_KEYS,
  labelLegacyTranscriptProjection,
  unofficialInterimLabels,
} from './grades-transcript-unofficial-label.helper';

function buildService() {
  const prisma = {
    students: {
      findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
    },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        term_id: 'term-1',
        subject_id: 'subject-1',
        subject_name: 'Mathematics',
        subject_code: 'MATH',
        total_points: 0.8,
        total_max: 1,
      },
    ]),
    terms: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'term-1',
          name: 'Term 1',
          start_date: new Date('2026-01-10T00:00:00.000Z'),
        },
      ]),
    },
  };
  const gradesCrud = {
    loadGradeRanges: jest.fn().mockResolvedValue([]),
    calculateLetterGrade: jest.fn().mockReturnValue('A'),
  };
  return new GradesTranscriptService(
    prisma as unknown as PrismaService,
    gradesCrud as unknown as GradesCrudService,
  );
}

describe('GradesTranscriptService FR-014 unofficial interim relabel', () => {
  it('FR-014 labels the legacy transcript unofficial interim with an explicit as-of and no seal or issuance reference', async () => {
    const before = Date.now();
    const result = await buildService().generateTranscript(
      'student-1',
      'tenant-1',
    );
    const after = Date.now();

    expect(result.labels).toMatchObject({
      scope: 'interim',
      authenticity: 'unofficial',
      issuance_reference: null,
      seal: null,
      inclusion_rule: LEGACY_TRANSCRIPT_INCLUSION_RULE,
      omissions: { enumerated: false },
      official_route: 'signed_issuance',
    });
    // The as-of boundary is the exact instant of the read, stated in ISO-8601.
    expect(result.labels.as_of).toBe(result.generatedAt.toISOString());
    const asOf = Date.parse(result.labels.as_of);
    expect(asOf).toBeGreaterThanOrEqual(before);
    expect(asOf).toBeLessThanOrEqual(after);
    // No official-artifact field anywhere at the top level of the response.
    for (const key of OFFICIAL_ARTIFACT_KEYS) {
      expect(result).not.toHaveProperty(key);
    }
    expect(JSON.stringify(result)).not.toMatch(/"authenticity":"official"/);
    // The projection content is unchanged by the relabel.
    expect(result.history).toHaveLength(1);
    expect(result.cumulativeAverage).toBe(80);
  });

  it('FR-014 strips any official-artifact key so an unofficial projection cannot present a seal', () => {
    const generatedAt = new Date('2026-11-10T08:00:00.000Z');
    const labelled = labelLegacyTranscriptProjection({
      generatedAt,
      history: [],
      seal: 'scanned-seal.png',
      issuance_id: 'iss-1',
      signature: 'abc',
      official: true,
    } as { generatedAt: Date; history: unknown[] });
    expect(labelled).not.toHaveProperty('seal');
    expect(labelled).not.toHaveProperty('issuance_id');
    expect(labelled).not.toHaveProperty('signature');
    expect(labelled).not.toHaveProperty('official');
    expect(labelled.labels.as_of).toBe('2026-11-10T08:00:00.000Z');
    expect(labelled.labels.authenticity).toBe('unofficial');
  });

  it('FR-014 refuses a projection without a valid as-of boundary', () => {
    expect(() => unofficialInterimLabels(new Date('not a date'))).toThrow(
      'TRANSCRIPT.SCOPE.AS_OF_REQUIRED',
    );
  });

  it('FR-014 states omissions instead of an empty pending list that would read as complete', () => {
    const labels = unofficialInterimLabels(
      new Date('2026-11-10T08:00:00.000Z'),
    );
    expect(labels).not.toHaveProperty('pending_results');
    expect(labels.omissions.enumerated).toBe(false);
    expect(labels.omissions.statement).toMatch(/not an official transcript/);
  });
});
