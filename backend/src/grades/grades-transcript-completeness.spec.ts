import { GradesTranscriptService } from './grades-transcript.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import { labelTranscript, type ResultState } from './transcript-labels.helper';
import { TranscriptLabelService } from './transcript-label.service';
import { RecordTranscriptLabelDto } from './dto/transcript-label.dto';

describe('GradesTranscriptService completeness', () => {
  it('INV-TRUTH-004 bounds the term lookup by every aggregated term', async () => {
    const aggregateRows = Array.from({ length: 101 }, (_, index) => ({
      term_id: `term-${index}`,
      subject_id: `subject-${index}`,
      subject_name: `Subject ${index}`,
      subject_code: `S${index}`,
      total_points: 1,
      total_max: 1,
    }));
    const allTerms = aggregateRows.map((row, index) => ({
      id: row.term_id,
      name: `Term ${index}`,
      start_date: new Date(Date.UTC(2000 + index, 0, 1)),
    }));
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
      $queryRaw: jest.fn().mockResolvedValue(aggregateRows),
      terms: {
        findMany: jest
          .fn()
          .mockImplementation(({ take }: { take: number }) =>
            Promise.resolve(allTerms.slice(0, take)),
          ),
      },
    };
    const gradesCrud = {
      loadGradeRanges: jest.fn().mockResolvedValue([]),
      calculateLetterGrade: jest.fn().mockReturnValue('A'),
    };
    const service = new GradesTranscriptService(
      prisma as unknown as PrismaService,
      gradesCrud as unknown as GradesCrudService,
    );

    const result = await service.generateTranscript('student-1', 'tenant-1');

    expect(prisma.terms.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: aggregateRows.map((row) => row.term_id) },
        tenant_id: 'tenant-1',
      },
      take: 101,
    });
    expect(result.history).toHaveLength(101);
    expect(result.history.map((term) => term.termName)).toContain('Term 100');
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.8 (BP-BLUEPRINT-0586-001). Completeness (interim /
 * final) and authenticity (official / unofficial) are independent labels. All four
 * combinations are allowed when their own rule holds; pending, appealed and omitted
 * results are named on an interim transcript; a seal never implies finality, and
 * satisfying the completeness rule never implies authenticity. The real
 * TranscriptLabelService persists the labels append-only and refuses a forbidden
 * combination before any write.
 */
describe('GradesTranscriptService completeness', () => {
  const TENANT = 'tenant-A';
  const REQUEST = '40000000-0000-4000-8000-000000000061';
  const results: Array<{ course_code: string; state: ResultState }> = [
    { course_code: 'MATH', state: 'released' },
    { course_code: 'PHYS', state: 'pending' },
    { course_code: 'CHEM', state: 'appealed' },
    { course_code: 'ART', state: 'omitted' },
  ];
  const issuance = { issuance_id: 'iss-1', key_id: 'issuer-1/v1' };

  function labelService() {
    const written: Array<Record<string, unknown>> = [];
    const tx = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'registrar', organization_id: null }]),
      },
      transcript_requests: {
        findFirst: jest.fn().mockResolvedValue({ id: REQUEST }),
      },
      transcript_label_records: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: `label-${written.length + 1}`, ...data };
          written.push(row);
          return row;
        }),
      },
    };
    const prisma = {
      transcript_label_records: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return {
      written,
      audit,
      service: new TranscriptLabelService(prisma as never, audit as never),
    };
  }
  const dto = (over: Partial<RecordTranscriptLabelDto>) =>
    ({
      intent_id: '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
      scope: 'interim',
      authenticity: 'unofficial',
      as_of: '2026-11-01T00:00:00.000Z',
      completeness_rule_satisfied: false,
      results,
      ...over,
    }) as RecordTranscriptLabelDto;

  it('BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results', async () => {
    // Every combination of the two axes is labelled exactly as asked.
    for (const scope of ['interim', 'final'] as const) {
      for (const authenticity of ['official', 'unofficial'] as const) {
        const labels = labelTranscript({
          scope,
          authenticity,
          as_of: scope === 'interim' ? '2026-11-01T00:00:00.000Z' : null,
          completeness_rule_satisfied: scope === 'final',
          results: scope === 'interim' ? results : [],
          issuance: authenticity === 'official' ? issuance : null,
        });
        expect(labels.scope).toBe(scope);
        expect(labels.authenticity).toBe(authenticity);
        expect(labels.issuance_reference).toEqual(
          authenticity === 'official' ? issuance : null,
        );
        if (scope === 'interim') {
          expect(labels.pending_results).toEqual(['PHYS']);
          expect(labels.appealed_results).toEqual(['CHEM']);
          expect(labels.omitted_results).toEqual(['ART']);
        }
      }
    }
    // A seal does not make a transcript final.
    expect(() =>
      labelTranscript({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: false,
        results,
        issuance,
      }),
    ).toThrow(
      expect.objectContaining({ code: 'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED' }),
    );
    // A complete transcript is not official without an issuance.
    expect(() =>
      labelTranscript({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: true,
        results: [],
        issuance: null,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
      }),
    );
    // An unofficial transcript never carries a seal reference.
    expect(() =>
      labelTranscript({
        scope: 'interim',
        authenticity: 'unofficial',
        as_of: '2026-11-01T00:00:00.000Z',
        completeness_rule_satisfied: false,
        results,
        issuance,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL',
      }),
    );

    // The service persists an interim unofficial label naming each open result.
    const env = labelService();
    const row = await env.service.recordLabels(
      REQUEST,
      TENANT,
      'registrar-1',
      dto({}),
    );
    expect(row).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      scope: 'interim',
      authenticity: 'unofficial',
      pending_results: ['PHYS'],
      appealed_results: ['CHEM'],
      omitted_results: ['ART'],
    });
    expect(env.audit.logAwait).toHaveBeenCalledTimes(1);

    // Forbidden combinations are refused before any write.
    for (const [over, code] of [
      [
        { scope: 'final', as_of: null, completeness_rule_satisfied: false },
        'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED',
      ],
      [{ scope: 'interim', as_of: null }, 'TRANSCRIPT.SCOPE.AS_OF_REQUIRED'],
      [
        {
          scope: 'final',
          as_of: null,
          completeness_rule_satisfied: true,
          authenticity: 'official',
        },
        'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
      ],
    ] as const) {
      const refused = labelService();
      await expect(
        refused.service.recordLabels(
          REQUEST,
          TENANT,
          'registrar-1',
          dto(over as Partial<RecordTranscriptLabelDto>),
        ),
      ).rejects.toMatchObject({ response: { code } });
      expect(refused.written).toHaveLength(0);
    }
  });
});
