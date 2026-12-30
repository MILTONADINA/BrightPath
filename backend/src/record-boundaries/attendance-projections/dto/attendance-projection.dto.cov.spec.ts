import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import { RecordBoundariesAttendanceProjectionQueryDto } from './attendance-projection.dto';

describe('attendance projection query dto', () => {
  it('coerces the page limit', () => {
    const dto = plainToInstance(RecordBoundariesAttendanceProjectionQueryDto, {
      from: '2026-09-01',
      to: '2026-11-30',
      limit: '20',
    });
    expect(dto.limit).toBe(20);
    const typed = defaultMetadataStorage.findTypeMetadata(
      RecordBoundariesAttendanceProjectionQueryDto,
      'limit',
    );
    expect(typed?.typeFunction({ object: dto, property: 'limit' })).toBe(
      Number,
    );
  });
});
