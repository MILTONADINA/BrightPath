import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AttendanceReportQueryDto,
  ClassPerformanceReportQueryDto,
} from './report-dataset-query.dto';

const UUID_A = '00000000-0000-4000-8000-000000000001';
const UUID_B = '00000000-0000-4000-8000-000000000002';

describe('report dataset query DTOs', () => {
  it('accepts the complete validated report contracts', async () => {
    const attendance = plainToInstance(AttendanceReportQueryDto, {
      classSectionId: UUID_A,
      startDate: '2026-08-01',
      endDate: '2026-08-14',
    });
    const performance = plainToInstance(ClassPerformanceReportQueryDto, {
      classSectionId: UUID_A,
      academicYearId: UUID_B,
    });
    expect(await validate(attendance)).toEqual([]);
    expect(await validate(performance)).toEqual([]);
  });

  it.each([
    [
      {
        classSectionId: 'not-a-uuid',
        startDate: '2026-08-01',
        endDate: '2026-08-14',
      },
    ],
    [
      {
        classSectionId: UUID_A,
        startDate: '2026-02-30',
        endDate: '2026-03-01',
      },
    ],
    [
      {
        classSectionId: UUID_A,
        startDate: '2026-08-14',
        endDate: '2026-08-01',
      },
    ],
    [
      {
        classSectionId: UUID_A,
        startDate: '2026-08-01T00:00:00Z',
        endDate: '2026-08-14',
      },
    ],
  ])('rejects an invalid attendance query %#', async (input) => {
    expect(
      await validate(plainToInstance(AttendanceReportQueryDto, input)),
    ).not.toHaveLength(0);
  });

  it.each([
    [{ classSectionId: 'not-a-uuid', academicYearId: UUID_B }],
    [{ classSectionId: UUID_A, academicYearId: 'not-a-uuid' }],
  ])('rejects an invalid class-performance query %#', async (input) => {
    expect(
      await validate(plainToInstance(ClassPerformanceReportQueryDto, input)),
    ).not.toHaveLength(0);
  });
});
