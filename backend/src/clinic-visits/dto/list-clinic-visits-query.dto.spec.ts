import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ClinicVisitPaginationQueryDto,
  ListClinicVisitsQueryDto,
} from './list-clinic-visits-query.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

async function propertiesWithErrors(
  type: typeof ListClinicVisitsQueryDto | typeof ClinicVisitPaginationQueryDto,
  payload: Record<string, unknown>,
) {
  const dto = plainToInstance(type, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return {
    dto,
    properties: errors.map((error) => error.property),
  };
}

describe('ListClinicVisitsQueryDto', () => {
  it('defaults to the bounded first page', async () => {
    const result = await propertiesWithErrors(ListClinicVisitsQueryDto, {});
    expect(result.properties).toEqual([]);
    expect(result.dto.page).toBe(1);
    expect(result.dto.limit).toBe(100);
  });

  it('transforms and accepts page, limit, UUID filters, and date filters', async () => {
    const result = await propertiesWithErrors(ListClinicVisitsQueryDto, {
      page: '2',
      limit: '25',
      studentId: UUID,
      attendedBy: UUID,
      startDate: '2026-08-01',
      endDate: '2026-08-12',
    });
    expect(result.properties).toEqual([]);
    expect(result.dto.page).toBe(2);
    expect(result.dto.limit).toBe(25);
  });

  it.each([
    [{ page: 0 }, 'page'],
    [{ page: 100001 }, 'page'],
    [{ limit: 0 }, 'limit'],
    [{ limit: 101 }, 'limit'],
    [{ limit: 'many' }, 'limit'],
    [{ studentId: 'not-a-uuid' }, 'studentId'],
    [{ attendedBy: 'not-a-uuid' }, 'attendedBy'],
    [{ startDate: '12/08/2026' }, 'startDate'],
    [{ endDate: '2026-08-12T10:00:00Z' }, 'endDate'],
    [{ unknown: 'field' }, 'unknown'],
  ])('rejects %p', async (payload, property) => {
    const result = await propertiesWithErrors(
      ListClinicVisitsQueryDto,
      payload,
    );
    expect(result.properties).toContain(property);
  });

  it('validates the pagination-only student-history query', async () => {
    const valid = await propertiesWithErrors(ClinicVisitPaginationQueryDto, {
      page: '4',
      limit: '50',
    });
    expect(valid.properties).toEqual([]);
    expect(valid.dto.page).toBe(4);
    expect(valid.dto.limit).toBe(50);
  });
});
