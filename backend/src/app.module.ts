import { SessionSecondFactorModule } from './auth/role-grants/session-second-factor';
import { validateAppEnv } from './app-env-validation';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaService } from './prisma/prisma.service';
import { PostgresThrottlerStorage } from './cache/postgres-throttler.storage';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { DeviceClaimStripInterceptor } from './common/interceptors/device-claim-strip.interceptor';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MachineCredentialBoundaryGuard } from './common/guards/machine-credential-boundary.guard';
import { AuthModule } from './auth/auth.module';
import { PrincipalCapabilitiesModule } from './auth/principal-capabilities.module';
import { RoleGrantsModule } from './auth/role-grants/role-grants.module';
import { ApproverGrantsHttpModule } from './approver-grants/approver-grants-http.module';
import { SchoolCapabilityGrantsModule } from './school-capability-grants/school-capability-grants.module';
import { SchoolCapabilityReadsModule } from './school-capability-grants/school-capability-reads.module';
import { UsersModule } from './users/users.module';
import { AcademicModule } from './academic/academic.module';
import { FinanceModule } from './finance/finance.module';
import { PurchasesModule } from './purchases/purchases.module';
import { OperationDecisionModule } from './finance/operation-decisions/operation-decision.module';
import { FinanceAdjustmentsModule } from './finance-adjustments/finance-adjustments.module';
import { FinanceCollectionModule } from './finance-collection/finance-collection.module';
import { FinanceLedgerModule } from './finance-collection/ledger/finance-ledger.module';
import { FinanceCollectionProviderModule } from './finance-collection/provider/finance-collection-provider.module';
import { CommunicationModule } from './communication/communication.module';
import { PrismaModule } from './prisma/prisma.module';
import { CacheModule } from './cache/cache.module';

import { QueueModule } from './queues/queue.module';
import { SearchModule } from './search/search.module';
import { ExportModule } from './export/export.module';
import { NotificationModule } from './notifications/notification.module';
import { CalendarModule } from './calendar/calendar.module';
import { StudentsModule } from './students/students.module';
import { StaffModule } from './staff/staff.module';
import { StaffHireModule } from './staff/hire/hire-existing-member.module';
import { ClassesModule } from './classes/classes.module';
import { AttendanceModule } from './attendance/attendance.module';
import { EnrolmentCreateModule } from './enrolment-create/enrolment-create.module';
import { LearnerOnboardModule } from './learner-onboard/learner-onboard.module';
import { AttendanceConfiguredModule } from './attendance/attendance-configured.module';
import { TertiaryAttendanceDecisionsModule } from './attendance/tertiary-attendance-decisions.module';
import { AcademicVersionsModule } from './academic-versions/academic-versions.module';
import { RecordBoundariesAttendanceExportsModule } from './record-boundaries/attendance-exports/attendance-exports.module';
import { RecordBoundariesAttendanceProjectionsModule } from './record-boundaries/attendance-projections/attendance-projections.module';
import { RecordBoundariesReportCardIssuesModule } from './record-boundaries/report-cards/report-card-issues.module';
import { ReportCardReleaseModule } from './record-boundaries/report-cards/release/report-card-release.module';
import { RecordBoundariesTransfersModule } from './record-boundaries/transfers/transfers.module';
import { RecordBoundariesFinanceModule } from './record-boundaries/finance/record-boundaries-finance.module';
import { RecordBoundariesMessagesModule } from './record-boundaries/messages/record-boundaries-messages.module';
import { WorkflowContractModule } from './workflow-contract/workflow-contract.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { GuardiansModule } from './guardians/guardians.module';
import { HealthModule } from './health/health.module';
import { MedicalRecordsModule } from './medical-records/medical-records.module';
import { ClinicVisitsModule } from './clinic-visits/clinic-visits.module';
import { ClinicalEncountersModule } from './clinical-encounters/clinical-encounters.module';
import { ClinicalEmergencyModule } from './clinical-emergency/clinical-emergency.module';
import { ClinicalScreeningModule } from './clinical-screening/clinical-screening.module';
import { ClinicalReferralModule } from './clinical-referrals/clinical-referral.module';
import { ClinicalBillingModule } from './clinical-billing/clinical-billing.module';
import { ClinicalMedicationModule } from './clinical-medication/clinical-medication.module';
import { ImmunizationsModule } from './immunizations/immunizations.module';
import { CounselingModule } from './counseling/counseling.module';
import { GradesModule } from './grades/grades.module';
import { WorkLeaveModule } from './staff/work-leave/work-leave.module';
import { SmsModule } from './communication/sms/sms.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { ReportCardsModule } from './academic/report-cards/report-cards.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { LmsVideoProviderModule } from './integrations/lms-video-provider.module';
import { LmsVideoLessonsModule } from './lms/video/lms-video-lessons.module';
import { LmsVideoCallbacksModule } from './lms/video-participation/lms-video-callbacks.module';
import { VideoRecordingModule } from './lms/video-recording/video-recording.module';
// New modules for 100% BLUEPRINT coverage
import { LibraryModule } from './library/library.module';
import { AdmissionsModule } from './admissions/admissions.module';
import { WaveJWiringModule } from './wiring/wave-j.wiring.module';
import { AdmissionsEvidenceModule } from './admissions/admissions-evidence.module';
import { AdmissionsReviewModule } from './admissions/admissions-review.module';
import { AdmissionsDecisionModule } from './admissions/admissions-decision.module';
import { AdmissionsOfferModule } from './admissions/admissions-offer.module';
import { AdmissionsCapacityModule } from './admissions/admissions-capacity.module';
import { AdmissionsCorrectionModule } from './admissions/admissions-correction.module';
import { AdmissionsAppealModule } from './admissions/admissions-appeal.module';
import { AdmissionsLeadModule } from './admissions/admissions-lead.module';
import { AdmissionsExpiryModule } from './admissions/admissions-expiry.module';
import { TransportModule } from './transport/transport.module';
import { UxJourneysModule } from './ux-journeys/ux-journeys.module';
import { InstitutionModelModule } from './institution-model/institution-model.module';
import { InstitutionRulesModule } from './institution-rules/institution-rules.module';
import { OrganizationAuthorityModule } from './organization/organization-authority.module';
import { OrganizationInstitutionsModule } from './organization/organization-institutions.module';
import { UniversityStructureVersionsModule } from './university/university-structure-versions.module';
import { ProviderMoneyMessagesIdentityModule } from './finance/provider-money-messages-identity.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { AlumniModule } from './alumni/alumni.module';
import { RecruitmentModule } from './recruitment/recruitment.module';
import { AlumniOutcomesModule } from './alumni-outcomes/alumni-outcomes.module';
import { TertiaryModule } from './tertiary/tertiary.module';
import { BoardingModule } from './boarding/boarding.module';
import { BoardingDietLimitsModule } from './boarding/boarding-diet-limits.module';
import { DisciplinaryModule } from './disciplinary/disciplinary.module';
import { WaveMWiringModule } from './wiring/wave-m.wiring.module';
import { TvetModule } from './tvet/tvet.module';
import { WaveC1WiringModule } from './wiring/wave-c1.wiring.module';
import { ActivitiesModule } from './activities/activities.module';
import { OperatorEvidenceModule } from './audit/operator-evidence/operator-evidence.module';
import { CohortProfilesModule } from './cohort-profiles/cohort-profiles.module';
import { WaveDWiringModule } from './wiring/wave-d.wiring.module';
import { AssetsModule } from './assets/assets.module';
import { CommonModule } from './common/common.module';
import { SecurityContentModule } from './common/security-content/security-content.module';
import { AuthorityFieldGuard } from './common/security-content/authority-field.guard';
import { SupabaseModule } from './supabase/supabase.module';
import { InstitutionModule } from './institution/institution.module';
import { PaymentStatusModule } from './finance/payment-status/payment-status.module';
import { EmploymentCurrentTransitionModule } from './staff/employment-current-transition.module';
import { PlatformPerformanceModule } from './platform-performance/platform-performance.module';
import { OrganizationModule } from './organization/organization.module';
import { PlatformModule } from './platform/platform.module';
import { AssessmentsModule } from './assessments/assessments.module';
import { TeacherModule } from './teacher/teacher.module';
import { DepartmentsModule } from './departments/departments.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { ExamsModule } from './exams/exams.module';
import { UniversityModule } from './university/university.module';
import { ResearchCatalogueModule } from './university/research-catalogue/research-catalogue.module';
import { TimetableModule } from './timetable/timetable.module';
import { LabModule } from './lab/lab.module';
import { SettingsModule } from './settings/settings.module';
import { LocalePolicyModule } from './locale-policy/locale-policy.module';
import { HodModule } from './hod/hod.module';
import { OwnerModule } from './owner/owner.module';
import { FinancialModule } from './financial/financial.module';
import { SecurityModule } from './security/security.module';
import { SecurityKeysSupplyChainModule } from './auth/security-keys-supply-chain.module';
import { ParentsModule } from './parents/parents.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { GdprModule } from './gdpr/gdpr.module';
import { AiModule } from './ai/ai.module';
import { ItSupportModule } from './it-support/it-support.module';
import { LogsModule } from './logs/logs.module';
import { ConsentsModule } from './consents/consents.module';
import { SyncModule } from './sync/sync.module';
import { SubscriptionPolicyModule } from './subscriptions/policies/subscription-policy.module';
import { EntitlementsModule } from './entitlements/entitlements.module';
import { TenancyLifecycleModule } from './tenancy-lifecycle/tenancy-lifecycle.module';
import { AuthorityGenerationGuard } from './tenancy-lifecycle/authority-generation.guard';
import { LifecycleBoundaryGuard } from './tenancy-lifecycle/lifecycle-boundary.guard';
import { PlatformTenantLifecycleModule } from './platform/tenant-lifecycle/platform-tenant-lifecycle.module';
import { LmsModule } from './lms/lms.module';
import { LmsGovernedRecordsModule } from './lms/governed-records/lms-governed-records.module';
import { LmsOfflineExperienceModule } from './lms/lms-offline-experience.module';
import { OfflineModule } from './offline/offline.module';
import { AdminModule } from './admin/admin.module';
import { AuthCalendarBillingModule } from './auth-calendar-billing/auth-calendar-billing.module';
import { FilesModule } from './files/files.module';
import { StorageModule } from './storage/storage.module';
import { RealTimeMessagesModule } from './messages/messages.module';
import { AppVersionModule } from './app-version/app-version.module';
import { BackupModule } from './backup/backup.module';
import { AuditModule } from './audit/audit.module';
import { ReportProjectionModule } from './reports/report-projection.module';
import { WinstonLoggerModule } from './common/logger/winston.config';
import { SubscriptionModule } from './subscriptions/subscription.module';
import { SaasLifecycleModule } from './subscriptions/lifecycle/saas-lifecycle.module';
import { SubscriptionGuard } from './common/guards/subscription.guard';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';
import { EnumerationSignalInterceptor } from './common/security-signals/enumeration-signal.interceptor';
import { LoginBudgetGuard } from './common/session-custody/login-budget.guard';
import { MustChangePasswordGuard } from './auth/must-change-password.guard';
import { MfaPolicyGuard } from './auth/mfa-policy.guard';
import {
  AmbiguousCredentialGuard,
  BffIntakeGate,
} from './auth/bff-intake.gate';
import { CredentialChannelGuard } from './auth/web-credentials/credential-channel.guard';
import { PurposeElevationInterceptor } from './auth/web-credentials/purpose-elevation.interceptor';
import { bffWebSessionRegistered } from './auth/bff-config.helper';
import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';
import { RELEASE_EVIDENCE_PROVIDERS } from './common/guards/release-evidence.providers';
import { ReleasePreGateThrottlerGuard } from './common/guards/release-pregate-throttler.guard';
import { throttlerTiers } from './common/guards/throttler-tiers.helper';
import { ReleaseOperationGuard } from './common/guards/release-operation.guard';
import { ReleaseControlModule } from './release-control/release-control.module';
import { ReleaseCatalogueModule } from './release-catalogue/release-catalogue.module';
import { WorkflowTransitionGuard } from './common/guards/workflow-transition.guard';
import { CredentialChannelGuard as SurfaceCredentialChannelGuard } from './common/guards/credential-channel.guard';
import { ClientVersionInterceptor } from './common/interceptors/client-version.interceptor';
import { EventsModule } from './events/events.module';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module';
import { ExamsMessagesModule } from './exams-messages/exams-messages.module';
import { PrincipalModule } from './principal/principal.module';
import { SecurityOpsModule } from './security-ops/security-ops.module';
import { ContentModule } from './content/content.module';
import { BillingModule } from './billing/billing.module';
import { UniversityExamsModule } from './university/university-exams.module';
import { TertiaryAttendanceModule } from './tertiary-attendance/tertiary-attendance.module';
import { ExamTimetableSlotsModule } from './exams/exam-timetable-slots.module';
import { KcseAnalyticsModule } from './analytics/kcse-analytics.module';
import { SignupIntentsModule } from './auth/signup-intents.module';
import { AuthCeremoniesModule } from './auth-ceremonies/auth-ceremonies.module';
import { ReportCardEmailModule } from './notifications/report-card-email.module';
import { AutomationWorkflowsModule } from './communication/automation-workflows.module';
import { MiscModule } from './misc/misc.module';
import { ImportModule } from './import/import.module';
import { AcademicPublicationModule } from './academic-publication/academic-publication.module';
import { DomainPersistenceModule } from './domain-persistence/domain-persistence.module';
import { ReleaseActivationModule } from './release-activation/release-activation.module';
import { ReleaseAuthorityModule } from './release-authority/release-authority.module';
import { BffResponseFenceInterceptor } from './release-authority/release-response-scope.interceptor';
import { ReleaseAdmissionSetModule } from './release-authority/release-admission-set.provider';
import { AnnouncementVersionsModule } from './communication/announcement-versions/announcement-versions.module';
import { IdentityModule } from './identity/identity.module';
import { LearnerMembershipModule } from './learner-membership/learner-membership.module';
import { WaveNWiringModule } from './wiring/wave-n.wiring.module';
import { ApiReplayModule } from './common/api-replay/api-replay.module';
import { PrivacyRightsModule } from './privacy-rights/privacy-rights.module';
import { ConductSafetyAssignmentReadModule } from './disciplinary/conduct/conduct-safety-assignment-read.module';
import { WaveA1WiringModule } from './wiring/wave-a1.wiring.module';
import { GovernedRecordsModule } from './queues/governed-records.module';
import { BoardingAssignmentsModule } from './boarding/boarding-assignments.module';
import { HrStaffAssignmentsModule } from './staff/hr-staff-assignments.module';
import { WaveA2WiringModule } from './wiring/wave-a2.wiring.module';
import { EnrolmentPrerequisiteReadsWiringModule } from './wiring/enrolment-prerequisite-reads.wiring.module';
import { WaveBWiringModule } from './wiring/wave-b.wiring.module';
import { PlatformPricingModule } from './platform-pricing/platform-pricing.module';

@Module({
  imports: [
    // Carries the request to the stored capability readers.
    SessionSecondFactorModule,
    WinstonLoggerModule,
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateAppEnv,
    }),
    // Rate limiting — 3 tiers (Batch 1.2). Storage is Postgres-backed so the
    // limits hold across all serverless instances (the in-memory default is
    // per-instance and resets on cold start). PrismaModule is @Global so the
    // factory can inject PrismaService. The tier list lives in
    // guards/throttler-tiers.helper.ts so INV-SEC-080 tests import it instead
    // of stubbing it.
    ThrottlerModule.forRootAsync({
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        throttlers: throttlerTiers(process.env),
        storage: new PostgresThrottlerStorage(prisma),
      }),
    }),
    CommonModule,
    // Feature 79: redirect allowlist and response-policy evidence services.
    SecurityContentModule,
    SupabaseModule,
    PrismaModule,
    // In-process cache + Postgres-native rate limiter (Render→Vercel Phase 3)
    CacheModule,

    QueueModule.forRoot(),
    SearchModule,
    ExportModule,
    NotificationModule,
    CalendarModule,
    AuthModule,
    PrincipalCapabilitiesModule,
    RoleGrantsModule,
    ApproverGrantsHttpModule,
    SchoolCapabilityGrantsModule,
    SchoolCapabilityReadsModule,
    UsersModule,
    AcademicModule,
    FinanceModule,
    PurchasesModule,
    OperationDecisionModule,
    FinanceAdjustmentsModule,
    FinanceCollectionModule,
    FinanceLedgerModule,
    FinanceCollectionProviderModule,
    CommunicationModule,
    StudentsModule,
    StaffModule,
    StaffHireModule,
    ClassesModule,
    AttendanceModule,
    EnrolmentCreateModule,
    LearnerOnboardModule,
    AttendanceConfiguredModule,
    TertiaryAttendanceDecisionsModule,
    AcademicVersionsModule,
    RecordBoundariesMessagesModule,
    RecordBoundariesFinanceModule,
    RecordBoundariesTransfersModule,
    RecordBoundariesReportCardIssuesModule,
    RecordBoundariesAttendanceExportsModule,
    RecordBoundariesAttendanceProjectionsModule,
    ReportCardReleaseModule,
    WorkflowContractModule,
    AnalyticsModule,
    GuardiansModule,
    MedicalRecordsModule,
    ClinicVisitsModule,
    ClinicalEncountersModule,
    ClinicalEmergencyModule,
    ClinicalScreeningModule,
    ClinicalReferralModule,
    ClinicalBillingModule,
    ClinicalMedicationModule,
    ImmunizationsModule,
    CounselingModule,
    HealthModule,
    GradesModule,
    WorkLeaveModule,
    SmsModule,
    ReportCardsModule,
    // New modules for 100% BLUEPRINT coverage
    LibraryModule,
    // Admissions: every route release-gated (FR-017, features/feature-04-admissions.md)
    AdmissionsModule,
    WaveJWiringModule,
    AdmissionsEvidenceModule,
    AdmissionsReviewModule,
    AdmissionsDecisionModule,
    AdmissionsOfferModule,
    AdmissionsCapacityModule,
    AdmissionsCorrectionModule,
    AdmissionsAppealModule,
    AdmissionsLeadModule,
    AdmissionsExpiryModule,
    TransportModule,
    UxJourneysModule,
    InstitutionModelModule,
    InstitutionRulesModule,
    ProviderMoneyMessagesIdentityModule,
    MaintenanceModule,
    // Feature 49 before AlumniModule: its static /alumni/journeys and
    // /alumni/chapters paths must not be shadowed by /alumni/:id.
    AlumniOutcomesModule,
    AlumniModule,
    RecruitmentModule,
    TertiaryModule,
    BoardingModule,
    BoardingDietLimitsModule,
    DisciplinaryModule,
    WaveMWiringModule,
    TvetModule,
    WaveC1WiringModule,
    ActivitiesModule,
    CohortProfilesModule,
    AssetsModule,
    InstitutionModule,
    PaymentStatusModule,
    EmploymentCurrentTransitionModule,
    PlatformPerformanceModule,
    OrganizationModule,
    OrganizationInstitutionsModule,
    OrganizationAuthorityModule,
    PlatformModule,
    TeacherModule,
    AssessmentsModule,
    DepartmentsModule,
    AssignmentsModule,
    ExamsModule,
    UniversityModule,
    ResearchCatalogueModule,
    LearnerMembershipModule,
    WaveNWiringModule,
    UniversityStructureVersionsModule,
    TimetableModule,
    LabModule,
    SettingsModule,
    LocalePolicyModule,
    HodModule,
    OwnerModule,
    OnboardingModule,
    IntegrationsModule,
    // Feature 72 (BPB-LMS-VIDEO-PROVIDER): every video operation is disabled
    // until the signed release profile lists it (OWNER-PROVIDER-001).
    LmsVideoProviderModule,
    LmsVideoLessonsModule,
    LmsVideoCallbacksModule,
    VideoRecordingModule,
    FinancialModule,
    SecurityModule,
    SecurityKeysSupplyChainModule,
    ParentsModule,
    // Misc owns the literal /enrollments/batch-operations route. It must be
    // inserted before EnrollmentsModule, whose GET /enrollments/:id would
    // otherwise capture "batch-operations" and reject it as a non-UUID.
    MiscModule,
    EnrollmentsModule,
    // New modules for full endpoint coverage
    GdprModule,
    AiModule,
    ItSupportModule,
    LogsModule,
    ConsentsModule,
    SyncModule,
    SubscriptionPolicyModule,
    EntitlementsModule,
    TenancyLifecycleModule,
    PlatformTenantLifecycleModule,
    LmsModule,
    LmsOfflineExperienceModule,
    LmsGovernedRecordsModule,
    OfflineModule,
    AdminModule,
    AuthCalendarBillingModule,
    FilesModule,
    StorageModule,
    // Real-time messaging infrastructure (Batch 10.3)
    RealTimeMessagesModule,
    // Native app version gating (Batch 11.3)
    AppVersionModule,
    // Tenant data backup/restore (P2 fix)
    BackupModule,
    AuditModule,
    OperatorEvidenceModule,
    ReportProjectionModule,
    SubscriptionModule,
    SaasLifecycleModule,
    // Real-time SSE event streaming (SG-18)
    EventsModule,
    // Feature flags system (SG-10)
    FeatureFlagsModule,
    // Portal-crawl 404 gap fills: tertiary exams, exam slots, message prefs,
    // admin DB browser
    ExamsMessagesModule,
    // Principal dashboard read endpoints (recipient/approval counts, alerts,
    // orphaned HODs) — portal /principal/* 404 gap fills
    PrincipalModule,
    SecurityOpsModule,
    ContentModule,
    BillingModule,
    UniversityExamsModule,
    TertiaryAttendanceModule,
    ExamTimetableSlotsModule,
    KcseAnalyticsModule,
    SignupIntentsModule,
    AuthCeremoniesModule,
    ReportCardEmailModule,
    AutomationWorkflowsModule,
    ImportModule,
    AcademicPublicationModule,
    DomainPersistenceModule,
    // Feature 15: release activation state machine + versioned announcements.
    ReleaseActivationModule,
    AnnouncementVersionsModule,
    IdentityModule,
    // INV-AUTHZ-045 / E9: one startup resolution of the staging admission set,
    // global so the identity gates and the feature-19 finance guards share it.
    ReleaseAdmissionSetModule,
    ReleaseControlModule,
    // Feature 39 FR-007/008/012: typed catalogue, startup totality, request gate.
    ReleaseCatalogueModule,
    // ADR-007 (Proposed): release-authority gate consulted by ReleaseAdmissionGuard.
    ReleaseAuthorityModule,
    ApiReplayModule,
    PrivacyRightsModule,
    WaveA1WiringModule,
    GovernedRecordsModule,
    BoardingAssignmentsModule,
    HrStaffAssignmentsModule,
    ConductSafetyAssignmentReadModule,
    WaveA2WiringModule,
    EnrolmentPrerequisiteReadsWiringModule,
    WaveBWiringModule,
    PlatformPricingModule,
    WaveDWiringModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,

    // INV-AUTHZ-028: no production profile is approved and the signed
    // operation-level authority envelope is still OPEN. This first global
    // guard contains every product route in deployed/production runtimes while
    // retaining only explicitly marked tenant-data-free health probes.
    // Review LOW (INV-AUTHZ-043): per-IP pre-gate budget on the durable
    // throttler storage, before the release gate's database snapshot. It does
    // not move AppThrottlerGuard (per-user metering stays after BFF intake).
    { provide: APP_GUARD, useClass: ReleasePreGateThrottlerGuard },
    ...RELEASE_EVIDENCE_PROVIDERS,
    { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
    // SEC-055: machine credentials stay session-disjoint, without bypassing
    // the pre-gate abuse budget or granting release/operation authority.
    { provide: APP_GUARD, useClass: MachineCredentialBoundaryGuard },
    // Feature 39: emergency disable, legacy generic-sync denial and the
    // closed-catalogue gate (FR-008/010/012/015).
    { provide: APP_GUARD, useClass: ReleaseOperationGuard },
    // Feature 94: handlers bound with @WorkflowTransition must resolve to a
    // published contract entry. Runs after the release containment guard.
    { provide: APP_GUARD, useClass: WorkflowTransitionGuard },
    // ADR-005 / AUTH-WEB-AC-004 (F10): a portal cookie plus a Bearer token is
    // refused on every request. Unconditional, because BffIntakeGate below is
    // registered only while BFF_WEB_SESSION_ENABLED=true (INV-SEC-035) and the
    // credential-confusion refusal must hold in production wiring either way.
    { provide: APP_GUARD, useClass: AmbiguousCredentialGuard },
    // ADR-005 web-session intake (AUTH-WEB-AC-004). Registered only when
    // BFF_WEB_SESSION_ENABLED=true (INV-SEC-035); placed before the throttler
    // so per-user metering and every policy guard see the cookie principal.
    ...(bffWebSessionRegistered(process.env)
      ? [{ provide: APP_GUARD, useClass: BffIntakeGate }]
      : []),
    // Feature 42 FR-004 stage two: credential-channel admission right after
    // the global authentication stage, before throttling, subscription,
    // password, MFA, route guards and every handler. Unconditional: with BFF
    // off no request carries BFF_SESSION, so an enabled op fails closed (503).
    { provide: APP_GUARD, useClass: CredentialChannelGuard },
    // Feature 35 FR-010: a Bearer request to an operation whose
    // @CredentialChannels entry names only BFF_SESSION (or cookie+Bearer) is
    // refused here, after intake verified any cookie principal and before any
    // handler or business effect. Unmarked operations are unchanged (ADR-007).
    { provide: APP_GUARD, useClass: SurfaceCredentialChannelGuard },
    // Feature 42 FR-009 purpose-bound elevation is NOT a global guard: it is
    // the PurposeElevationInterceptor below, so release gates and
    // authorization decide before step-up (INV-SEC-276).
    // Global rate limiting guard (Batch 1.2). AppThrottlerGuard meters per
    // authenticated user (JWT sub) instead of per-IP so shared-NAT school
    // routers don't let devices starve each other's budget (finding [4]).
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    // FR-006 (feature 34): login/ceremony budgets on the same durable
    // PostgresThrottlerStorage; env-configured, fails closed when unbound.
    // INV-SEC-123: strict (identifier, address) budget, charged narrow to wide,
    // address ceiling enforced outside explicit development and test.
    { provide: APP_GUARD, useClass: LoginBudgetGuard },
    // Feature 79 FR-002: prototype-pollution keys are refused on every route,
    // and the full authority-field rule on handlers that opt in, before any
    // policy guard, pipe or handler reads the body.
    { provide: APP_GUARD, useClass: AuthorityFieldGuard },
    // Global subscription enforcement guard (SG-3)
    // Runs after auth guards; skipped for @Public() and @SkipSubscription() routes
    { provide: APP_GUARD, useClass: SubscriptionGuard },
    // Global forced-password-change enforcement (server-side). 403s a flagged
    // user (profiles.must_change_password) on every route except @Public() and
    // @AllowPasswordChange() so the temp-credential holder cannot reach the API
    // from Flutter / any direct Bearer caller before rotating the password.
    { provide: APP_GUARD, useClass: MustChangePasswordGuard },
    // Global MFA policy enforcement. tenant_security_settings.require_mfa was
    // persisted and echoed back by the settings API but read by NOTHING, so a
    // tenant could switch mandatory 2FA on and every account kept full access
    // with a password alone. 403s a non-compliant caller on every route except
    // @Public() and @AllowWithoutMfa() (MFA status/enable/verify, own profile)
    // — that allowlist is why a blocked user can still become compliant.
    { provide: APP_GUARD, useClass: MfaPolicyGuard },
    // Feature 36 FR-003: durable authority generation, re-read on every
    // authenticated tenant request (no TTL). Runs after every guard that
    // resolves or polices the principal; a generation committed on another
    // instance since this one last admitted the principal denies the request
    // and drops this instance's tenant caches. @Public(), release probes and
    // bearer-less requests pass through unchanged.
    { provide: APP_GUARD, useClass: AuthorityGenerationGuard },
    // Feature 36 FR-023 / FR-010: restricted, suspended or cancelled tenants
    // authenticate (tenant-active.guard.ts) but reach only retained paths that
    // RETAINED_PATH_POLICY and RETAINED_PATH_GRANTS authorize (deny by default).
    { provide: APP_GUARD, useClass: LifecycleBoundaryGuard },
    // INV-SEC-236/260: only BFF session routes freeze final enveloped bytes
    // outside response transforms. Other routes retain the imported fence.
    { provide: APP_INTERCEPTOR, useClass: BffResponseFenceInterceptor },
    // INV-SEC-276 / Feature 42 FR-009: purpose-bound elevation on mapped
    // routes (BFF channel), evaluated after every guard and before every
    // other interceptor (no idempotency key is reserved for a refusal).
    { provide: APP_INTERCEPTOR, useClass: PurposeElevationInterceptor },
    // Global response format interceptor (A3.3)
    // ResponseInterceptor is provided once by the @Global CommonModule
    // (BDB-15: this second APP_INTERCEPTOR registration ran it twice per request).
    // Feature 81 FR-004/US-81.2: strip untrusted client device claims before
    // the idempotency fingerprint and every pipe (must stay BEFORE the
    // idempotency interceptor so rooted:true/false fingerprint identically).
    { provide: APP_INTERCEPTOR, useClass: DeviceClaimStripInterceptor },
    // Feature 35 FR-016 (O-35-1/2/4): out-of-window web builds answer
    // CLIENT.VERSION.UNSUPPORTED 426 before any handler; deprecated builds get
    // Deprecation/Sunset/Link. Native is log-only; no verified policy means
    // report-only. Registered before idempotency so a refusal reserves no key.
    { provide: APP_INTERCEPTOR, useClass: ClientVersionInterceptor },
    // Global idempotency interceptor (Batch 6.5)
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    // Round 1b AE-02 / INV-SEC-124: a principal's run of not-found/forbidden
    // answers on id-addressed reads becomes one security event (detection only).
    { provide: APP_INTERCEPTOR, useExisting: EnumerationSignalInterceptor },
  ],
})
export class AppModule {}
