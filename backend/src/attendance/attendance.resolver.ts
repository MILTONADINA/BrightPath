import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Resolver()
@UseGuards(SupabaseGuard)
export class AttendanceResolver {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Mutation(() => Boolean)
  async markAttendance(
    @CurrentUser() user: any,
    @Args('classId') classId: string,
    @Args('date') date: Date,
    @Args('status') status: string,
    @Args('studentIds', { type: () => [String] }) studentIds: string[],
  ) {
    await this.attendanceService.markBulkAttendance(
      user.sub,
      classId,
      date,
      studentIds,
      status,
    );
    return true;
  }
}
