import { Prisma } from '@prisma/client';

export interface TranscriptTermEntry {
  termName: string;
  startDate: Date | null;
  subjects: Map<
    string,
    {
      name: string | null | undefined;
      code: string | null | undefined;
      totalPoints: Prisma.Decimal;
      totalMax: Prisma.Decimal;
    }
  >;
}

/**
 * Round only at response boundaries. Number + Math.round turns the valid
 * midpoint (64.22 + 64.23) / 2 = 64.225 into 64.22 in both term and cumulative
 * transcript averages; Decimal half-up must display 64.23.
 */
export function aggregateTranscriptHistory(
  transcript: Map<string, TranscriptTermEntry>,
  letterGrade: (percentage: number) => string,
) {
  const calculatedHistory = Array.from(transcript.entries()).map(
    ([termId, data]) => {
      const calculatedSubjects = Array.from(data.subjects.values()).map((s) => {
        const exactPercentage = s.totalMax.gt(0)
          ? s.totalPoints.div(s.totalMax).mul(100)
          : new Prisma.Decimal(0);
        return {
          exactPercentage,
          subject: {
            subject: s.name,
            code: s.code,
            percentage: exactPercentage
              .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
              .toNumber(),
            grade: letterGrade(exactPercentage.toNumber()),
          },
        };
      });
      const exactTermAverage =
        calculatedSubjects.length > 0
          ? calculatedSubjects
              .reduce(
                (sum, subject) => sum.add(subject.exactPercentage),
                new Prisma.Decimal(0),
              )
              .div(calculatedSubjects.length)
          : new Prisma.Decimal(0);
      return {
        exactTermAverage,
        entry: {
          termId,
          termName: data.termName,
          year: data.startDate ? new Date(data.startDate).getFullYear() : 'N/A',
          subjects: calculatedSubjects.map(({ subject }) => subject),
          termAverage: exactTermAverage
            .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
            .toNumber(),
        },
      };
    },
  );
  const history = calculatedHistory.map(({ entry }) => entry);
  const cumulativeAverage =
    calculatedHistory.length > 0
      ? calculatedHistory
          .reduce(
            (sum, term) => sum.add(term.exactTermAverage),
            new Prisma.Decimal(0),
          )
          .div(calculatedHistory.length)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
          .toNumber()
      : 0;
  return { history, cumulativeAverage };
}
