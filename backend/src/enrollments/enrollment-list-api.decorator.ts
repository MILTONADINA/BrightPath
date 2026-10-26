import { ApiResponse } from '@nestjs/swagger';
import { EnrollmentListResponseDto } from './dto/enrollment-list-response.dto';

/** The typed 200 of `GET /enrollments`: a description-only 200 publishes no schema. */
export const ApiEnrollmentListOk = () =>
  ApiResponse({
    status: 200,
    description: 'Enrollments returned',
    type: EnrollmentListResponseDto,
  });
