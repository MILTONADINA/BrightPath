import { BadRequestException } from '@nestjs/common';
import { AssignStudentDto } from './dto/transport.dto';
import { narrowAssignStudent } from './transport-assign-student-input.helper';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('narrowAssignStudent', () => {
  it('treats a null tripId as route mode, never a trip assignment', () => {
    const dto = Object.assign(new AssignStudentDto(), {
      studentId: UUID,
      routeId: UUID,
      tripId: null,
    });
    expect(narrowAssignStudent(dto, 't').kind).toBe('route');
  });

  it('rejects a null tripId without a routeId', () => {
    const dto = Object.assign(new AssignStudentDto(), {
      studentId: UUID,
      tripId: null,
      consentRef: 'c',
      intentId: UUID,
    });
    expect(() => narrowAssignStudent(dto, 't')).toThrow(BadRequestException);
  });

  it('uses the trip branch only for a present tripId', () => {
    const dto = Object.assign(new AssignStudentDto(), {
      studentId: UUID,
      tripId: UUID,
      consentRef: 'c',
      intentId: UUID,
    });
    expect(narrowAssignStudent(dto, 't').kind).toBe('trip');
  });
});
