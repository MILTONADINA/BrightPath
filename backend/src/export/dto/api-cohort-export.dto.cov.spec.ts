import { plainToInstance } from 'class-transformer';
import {
  CohortExportContentQueryDto,
  CohortExportListQueryDto,
} from './api-cohort-export.dto';

describe('cohort export query dto transforms', () => {
  it('coerces limit and chunk', () => {
    expect(
      plainToInstance(CohortExportListQueryDto, { limit: '20' }).limit,
    ).toBe(20);
    expect(
      plainToInstance(CohortExportContentQueryDto, {
        retrieval_id: '11111111-1111-4111-8111-111111111111',
        chunk: '2',
      }).chunk,
    ).toBe(2);
  });
});
