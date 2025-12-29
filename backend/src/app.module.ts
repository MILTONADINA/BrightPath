import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AcademicModule } from './academic/academic.module';
import { FinanceModule } from './finance/finance.module';
import { CommunicationModule } from './communication/communication.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { GraphQLModule as CustomGraphQLModule } from './graphql/graphql.module';
import { QueueModule } from './queues/queue.module';
import { SearchModule } from './search/search.module';
import { ExportModule } from './export/export.module';
import { NotificationModule } from './notifications/notification.module';
import { CalendarModule } from './calendar/calendar.module';
import { StudentsModule } from './students/students.module';
import { StaffModule } from './staff/staff.module';
import { AcademicController } from './academic.controller';
import { ClassesModule } from './classes/classes.module';
import { AttendanceModule } from './attendance/attendance.module';
import { FinanceController } from './finance.controller';
import { AnalyticsModule } from './analytics/analytics.module';
import { GuardiansModule } from './guardians/guardians.module';
import { MedicalRecordsModule } from './medical-records/medical-records.module';
import { GradesModule } from './grades/grades.module';
import { LeaveModule } from './staff/leave/leave.module';
import { SmsModule } from './communication/sms/sms.module';
import { ReportCardsModule } from './academic/report-cards/report-cards.module';
// New modules for 100% BLUEPRINT coverage
import { LibraryModule } from './library/library.module';
import { TransportModule } from './transport/transport.module';
import { AlumniModule } from './alumni/alumni.module';
import { BoardingModule } from './boarding/boarding.module';
import { DisciplinaryModule } from './disciplinary/disciplinary.module';
import { TvetModule } from './tvet/tvet.module';
import { ActivitiesModule } from './activities/activities.module';
import { AssetsModule } from './assets/assets.module';
import { CommonModule } from './common/common.module';
import { SupabaseModule } from './supabase/supabase.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    CommonModule,
    SupabaseModule,
    PrismaModule,
    RedisModule,
    CustomGraphQLModule,
    QueueModule,
    SearchModule,
    ExportModule,
    NotificationModule,
    CalendarModule,
    AuthModule,
    UsersModule,
    AcademicModule,
    FinanceModule,
    CommunicationModule,
    StudentsModule,
    StaffModule,
    ClassesModule,
    AttendanceModule,
    AnalyticsModule,
    GuardiansModule,
    MedicalRecordsModule,
    GradesModule,
    LeaveModule,
    SmsModule,
    ReportCardsModule,
    // New modules for 100% BLUEPRINT coverage
    LibraryModule,
    TransportModule,
    AlumniModule,
    BoardingModule,
    DisciplinaryModule,
    TvetModule,
    ActivitiesModule,
    AssetsModule,
  ],
  controllers: [AppController, AcademicController, FinanceController],
  providers: [AppService],
})
export class AppModule {}
