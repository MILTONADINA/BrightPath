import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { Attendance } from '../types/attendance.type';
import { MarkAttendanceInput } from '../inputs/mark-attendance.input';
import { AttendanceService } from '../../attendance/attendance.service';

/**
 * Attendance GraphQL Resolver
 */
@Resolver(() => Attendance)
export class AttendanceResolver {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Query(() => [Attendance], { name: 'attendance' })
  async getAttendance(
    @Args('classId', { type: () => ID }) classId: string,
    @Args('date', { type: () => String }) date: string,
  ): Promise<any[]> {
    // Using 'system' user ID as fallback until auth context is fully integrated
    return this.attendanceService.findAllRecords(
      'system',
      classId,
      new Date(date),
    );
  }

  @Mutation(() => Boolean)
  async markAttendance(
    @Args('input', { type: () => MarkAttendanceInput })
    input: MarkAttendanceInput,
  ): Promise<boolean> {
    // Logic: Look up attendance record by student/date/class. If missing, create it.
    // Use the service method to handle logic (handles find/create record + upsert)
    // Assuming context has user, but for now using system fallback if unauthorized
    const userId = '00000000-0000-0000-0000-000000000000'; // System user fallback

    // Map GraphQL input to Service input
    // We reuse markBulkAttendance for simplicity as it handles the record existence check
    const status =
      input.status === 'EXPECTED'
        ? 'present'
        : input.status.toLowerCase() || 'present';

    await this.attendanceService.markBulkAttendance(
      userId,
      input.classId,
      new Date(input.date),
      [input.studentId], // Single student array
      status,
    );

    return true;
  }
}
