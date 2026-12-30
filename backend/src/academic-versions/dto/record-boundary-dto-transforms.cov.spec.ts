import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  RecordBoundaryCalendarDraftDto,
  RecordBoundaryCalendarListQueryDto,
  RecordBoundaryCalendarTermDto,
} from './record-boundary-calendar.dto';
import {
  RecordBoundaryResourceListQueryDto,
  RecordBoundaryResourcePublishDto,
  RecordBoundaryResourceSafetyDto,
  RecordBoundaryResourceWindowDto,
} from './record-boundary-resource.dto';

describe('record boundary dto transforms', () => {
  it('coerces list query numbers from query strings', () => {
    const cal = plainToInstance(RecordBoundaryCalendarListQueryDto, {
      limit: '25',
      before_version_no: '7',
    });
    expect(cal.limit).toBe(25);
    expect(cal.before_version_no).toBe(7);
    expect(
      plainToInstance(RecordBoundaryResourceListQueryDto, { limit: '40' })
        .limit,
    ).toBe(40);
  });

  it('instantiates nested members as their DTO classes', () => {
    const cal = plainToInstance(RecordBoundaryCalendarDraftDto, {
      terms: [{}],
    });
    expect(cal.terms[0]).toBeInstanceOf(RecordBoundaryCalendarTermDto);
    const res = plainToInstance(RecordBoundaryResourcePublishDto, {
      availability: [{}],
      safety_assertions: [{}],
    });
    expect(res.availability[0]).toBeInstanceOf(RecordBoundaryResourceWindowDto);
    expect(res.safety_assertions[0]).toBeInstanceOf(
      RecordBoundaryResourceSafetyDto,
    );
  });
});
