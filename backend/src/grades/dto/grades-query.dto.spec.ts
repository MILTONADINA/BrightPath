import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { GradesQueryDto } from './grades-query.dto';

describe('GradesQueryDto', () => {
  // Mirrors the global ValidationPipe (app-setup.ts): whitelist +
  // forbidNonWhitelisted. The root-cause bug was that filter params and
  // pagination params lived on two separate @Query() DTOs, so each rejected the
  // other's keys → 400. Now both live on ONE whitelist.
  const opts = { whitelist: true, forbidNonWhitelisted: true } as const;

  it('accepts teacher class-grades filters AND pagination on one DTO', () => {
    const dto = plainToInstance(GradesQueryDto, {
      classId: '7a6a436a-de4b-4ce6-9c11-f95bea13c116',
      subjectId: '2b1d8c4e-1111-4ce6-9c11-f95bea13c222',
      assessmentId: '3c2e9d5f-2222-4ce6-9c11-f95bea13c333',
      page: 2,
      limit: 50,
    });
    expect(validateSync(dto, opts)).toHaveLength(0);
  });

  it('inherits page/limit/after/before/sort from PaginationQueryDto', () => {
    const dto = plainToInstance(GradesQueryDto, {
      studentId: '4d3f0e6a-3333-4ce6-9c11-f95bea13c444',
      after: 'cursor-abc',
      sort: 'created_at:desc',
    });
    expect(validateSync(dto, opts)).toHaveLength(0);
  });

  it('still rejects a truly unknown property (forbidNonWhitelisted)', () => {
    const dto = plainToInstance(GradesQueryDto, { bogus: 'x' } as never);
    expect(validateSync(dto, opts).length).toBeGreaterThan(0);
  });

  it('rejects a non-UUID filter value', () => {
    const dto = plainToInstance(GradesQueryDto, { classId: 'not-a-uuid' });
    expect(validateSync(dto, opts).length).toBeGreaterThan(0);
  });

  it('enforces the pagination limit cap of 100', () => {
    const dto = plainToInstance(GradesQueryDto, { limit: 101 });
    expect(validateSync(dto, opts).length).toBeGreaterThan(0);
  });
});
