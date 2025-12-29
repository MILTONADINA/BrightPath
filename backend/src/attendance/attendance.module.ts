import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceResolver } from './attendance.resolver';

@Module({
  providers: [AttendanceService, AttendanceResolver],
  controllers: [AttendanceController],
  exports: [AttendanceService],
})
export class AttendanceModule {}
