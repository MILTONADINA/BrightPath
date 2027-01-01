import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AlumniOutcomesApproveChapterDto,
  AlumniOutcomesChapterListQueryDto,
  AlumniOutcomesCreateChapterDto,
  AlumniOutcomesGeographyQueryDto,
} from './alumni-outcomes-geography.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('alumni geography dtos', () => {
  it('accepts a geography query and a chapter create', async () => {
    const query = plainToInstance(AlumniOutcomesGeographyQueryDto, {
      organization_id: UUID,
      level: 'COUNTRY',
      filter_key: 'industry',
    });
    expect(await validate(query)).toHaveLength(0);
    const chapter = plainToInstance(AlumniOutcomesCreateChapterDto, {
      organization_id: UUID,
      intent_id: UUID,
      name: 'Nairobi',
      region_level: 'COUNTRY',
      region_code: 'KE',
      international: false,
      purpose_grant_ref: 'purpose-1',
      cohort_grant_ref: 'cohort-1',
    });
    expect(await validate(chapter)).toHaveLength(0);
    const region = plainToInstance(AlumniOutcomesCreateChapterDto, {
      ...chapter,
      region_code: 'KE-30',
    });
    expect(await validate(region)).toHaveLength(0);
  });

  it('coerces the chapter list limit and requires an approval ref', async () => {
    const list = plainToInstance(AlumniOutcomesChapterListQueryDto, {
      organization_id: UUID,
      limit: '10',
    });
    expect(await validate(list)).toHaveLength(0);
    expect(list.limit).toBe(10);
    const approval = plainToInstance(AlumniOutcomesApproveChapterDto, {
      organization_id: UUID,
      approval_ref: 'approval-1',
      intent_id: UUID,
      reviewed_digest: 'a'.repeat(64),
    });
    expect(await validate(approval)).toHaveLength(0);
  });
});
