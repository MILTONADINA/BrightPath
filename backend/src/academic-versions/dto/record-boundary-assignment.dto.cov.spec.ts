import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { RecordBoundaryAssignmentListQueryDto } from './record-boundary-assignment.dto';
import { RecordBoundaryCohortListQueryDto } from './record-boundary-cohort.dto';

describe('record boundary assignment and cohort list queries', () => {
  it('coerces page limits', () => {
    expect(
      plainToInstance(RecordBoundaryAssignmentListQueryDto, { limit: '50' })
        .limit,
    ).toBe(50);
    expect(
      plainToInstance(RecordBoundaryCohortListQueryDto, { limit: '50' }).limit,
    ).toBe(50);
  });
});
