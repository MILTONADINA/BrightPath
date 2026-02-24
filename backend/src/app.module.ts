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
import { OnboardingModule } from './onboarding/onboarding.module';
import { ReportCardsModule } from './academic/report-cards/report-cards.module';
import { IntegrationsModule } from './integrations/integrations.module';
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
import { InstitutionModule } from './institution/institution.module';
import { OrganizationModule } from './organization/organization.module';
import { PlatformModule } from './platform/platform.module';
import { AssessmentsModule } from './assessments/assessments.module';
import { TeacherModule } from './teacher/teacher.module';
import { DepartmentsModule } from './departments/departments.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { ExamsModule } from './exams/exams.module';
import { UniversityModule } from './university/university.module';
import { TimetableModule } from './timetable/timetable.module';
import { LabModule } from './lab/lab.module';
import { SettingsModule } from './settings/settings.module';
import { HodModule } from './hod/hod.module';
import { OwnerModule } from './owner/owner.module';
import { FinancialModule } from './financial/financial.module';
import { SecurityModule } from './security/security.module';
import { ParentsModule } from './parents/parents.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { GdprModule } from './gdpr/gdpr.module';
import { AiModule } from './ai/ai.module';
import { ItSupportModule } from './it-support/it-support.module';
import { LogsModule } from './logs/logs.module';
import { ConsentsModule } from './consents/consents.module';
import { SyncModule } from './sync/sync.module';
import { EntitlementsModule } from './entitlements/entitlements.module';
import { LmsModule } from './lms/lms.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    CommonModule,
    SupabaseModule,
    PrismaModule,
    RedisModule,

    QueueModule.forRoot(),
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
    InstitutionModule,
    OrganizationModule,
    PlatformModule,
    TeacherModule,
    AssessmentsModule,
    DepartmentsModule,
    AssignmentsModule,
    ExamsModule,
    UniversityModule,
    TimetableModule,
    LabModule,
    SettingsModule,
    HodModule,
    OwnerModule,
    OnboardingModule,
    IntegrationsModule,
    FinancialModule,
    SecurityModule,
    ParentsModule,
    EnrollmentsModule,
    // New modules for full endpoint coverage
    GdprModule,
    AiModule,
    ItSupportModule,
    LogsModule,
    ConsentsModule,
    SyncModule,
    EntitlementsModule,
    LmsModule,
  ],
  controllers: [AppController, AcademicController, FinanceController],
  providers: [AppService],
})
export class AppModule {}
