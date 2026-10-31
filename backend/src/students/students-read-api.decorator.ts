import { applyDecorators } from '@nestjs/common';
import { ApiParam, ApiResponse } from '@nestjs/swagger';
import {
  StudentCountResponseDto,
  StudentDetailResponseDto,
  StudentListResponseDto,
  StudentStatsResponseDto,
} from './dto/student-read-response.dto';

/** The typed 200 of each student read: a description-only 200 publishes no schema. */
export const ApiStudentListOk = () =>
  ApiResponse({
    status: 200,
    description: 'Paginated list of students',
    type: StudentListResponseDto,
  });

export const ApiStudentStatsOk = () =>
  ApiResponse({
    status: 200,
    description: 'Student statistics returned',
    type: StudentStatsResponseDto,
  });

export const ApiStudentCountOk = () =>
  ApiResponse({
    status: 200,
    description: 'Student count returned',
    type: StudentCountResponseDto,
  });

export const ApiStudentDetailOk = () =>
  applyDecorators(
    ApiParam({ name: 'id', format: 'uuid' }),
    ApiResponse({
      status: 200,
      description: 'Student details returned',
      type: StudentDetailResponseDto,
    }),
  );
