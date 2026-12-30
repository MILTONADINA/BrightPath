import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { WorkflowJobsScheduleListQueryDto } from './workflow-files-offline-jobs.dto';

describe('schedule list query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(WorkflowJobsScheduleListQueryDto, {
      limit: '7',
    });
    expect(dto.limit).toBe(7);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
