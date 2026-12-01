import { withGradingSystemsFindMany } from './grading-systems-findmany.spec-helper';
import { BadRequestException } from '@nestjs/common';
import { computeCorrectionValues } from './grades-revision-values.helper';

const grade = {
  assessment_id: 'a1',
  marks_obtained: 70,
  max_marks: 100,
  letter_grade: 'C',
  remarks: 'ok',
} as never;

function prismaWith(opts: { assessmentMax?: number | null } = {}) {
  const assessmentMax =
    opts.assessmentMax === undefined ? 100 : opts.assessmentMax;
  return {
    assessments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          assessmentMax === null ? null : { max_marks: assessmentMax },
        ),
    },
    grading_systems: withGradingSystemsFindMany({
      findFirst: jest.fn().mockResolvedValue(null),
    }),
  };
}

describe('computeCorrectionValues', () => {
  it('rejects a correction that changes nothing', async () => {
    await expect(
      computeCorrectionValues(prismaWith() as never, 't1', grade, {} as never),
    ).rejects.toThrow(BadRequestException);
  });

  it('recomputes the letter from the new marks when no letter is supplied', async () => {
    const out = await computeCorrectionValues(
      prismaWith() as never,
      't1',
      grade,
      { marks_obtained: 95 } as never,
    );
    expect(out).toEqual({
      marks_obtained: 95,
      max_marks: 100,
      letter_grade: 'A',
      remarks: 'ok',
    });
  });

  it('keeps an explicitly supplied letter instead of recomputing', async () => {
    const out = await computeCorrectionValues(
      prismaWith() as never,
      't1',
      grade,
      { marks_obtained: 95, letter_grade: 'B+' } as never,
    );
    expect(out.letter_grade).toBe('B+');
  });

  it('persists the SERVER assessment max, not the stored grade max, and scores against it', async () => {
    const out = await computeCorrectionValues(
      prismaWith({ assessmentMax: 50 }) as never,
      't1',
      grade,
      { marks_obtained: 45 } as never,
    );
    expect(out.max_marks).toBe(50);
    expect(out.letter_grade).toBe('A'); // 45/50 = 90%
  });

  it('falls back to the grade max and scores 0% when the assessment is unknown and the max is zero', async () => {
    const zeroMax = { ...(grade as object), max_marks: 0 } as never;
    const out = await computeCorrectionValues(
      prismaWith({ assessmentMax: null }) as never,
      't1',
      zeroMax,
      { marks_obtained: 0 } as never,
    );
    expect(out.max_marks).toBe(0);
    expect(out.letter_grade).toBe('F');
  });

  it('a remarks-only correction keeps prior marks and letter', async () => {
    const out = await computeCorrectionValues(
      prismaWith() as never,
      't1',
      grade,
      { remarks: 'typo fixed' } as never,
    );
    expect(out).toEqual({
      marks_obtained: 70,
      max_marks: 100,
      letter_grade: 'C',
      remarks: 'typo fixed',
    });
  });

  it('refuses marks above the assessment max', async () => {
    await expect(
      computeCorrectionValues(
        prismaWith({ assessmentMax: 50 }) as never,
        't1',
        grade,
        { marks_obtained: 60 } as never,
      ),
    ).rejects.toMatchObject({
      message: expect.stringContaining('cannot exceed'),
    });
  });
});
