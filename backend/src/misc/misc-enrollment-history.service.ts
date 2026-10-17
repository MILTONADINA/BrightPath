import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ExitEnrollmentDto,
  RepeatEnrollmentDto,
  TransferEnrollmentDto,
} from './dto/misc-enrollment.dto';
import {
  currentEnrollmentForStudent,
  enrollmentHistoryForClass,
  enrollmentHistoryForStudent,
  exitEnrollmentHistory,
  repeatEnrollmentHistory,
  transferEnrollmentHistory,
} from './misc-enrollment-history-operations.helper';

/** Class-placement history; all target authorization lives in one helper. */
@Injectable()
export class MiscEnrollmentHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  transfer(userId: string, dto: TransferEnrollmentDto) {
    return transferEnrollmentHistory(this.prisma, userId, dto);
  }

  repeat(userId: string, dto: RepeatEnrollmentDto) {
    return repeatEnrollmentHistory(this.prisma, userId, dto);
  }

  exit(userId: string, dto: ExitEnrollmentDto) {
    return exitEnrollmentHistory(this.prisma, userId, dto);
  }

  historyForStudent(userId: string, studentId: string) {
    return enrollmentHistoryForStudent(this.prisma, userId, studentId);
  }

  historyForClass(userId: string, classId: string) {
    return enrollmentHistoryForClass(this.prisma, userId, classId);
  }

  currentForStudent(userId: string, studentId: string) {
    return currentEnrollmentForStudent(this.prisma, userId, studentId);
  }
}
