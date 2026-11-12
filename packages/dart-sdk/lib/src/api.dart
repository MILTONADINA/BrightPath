//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

import 'package:dio/dio.dart';
import 'package:built_value/serializer.dart';
import 'package:brightpath_api/src/serializers.dart';
import 'package:brightpath_api/src/auth/api_key_auth.dart';
import 'package:brightpath_api/src/auth/basic_auth.dart';
import 'package:brightpath_api/src/auth/bearer_auth.dart';
import 'package:brightpath_api/src/auth/oauth.dart';
import 'package:brightpath_api/src/api/ai_api.dart';
import 'package:brightpath_api/src/api/academic_api.dart';
import 'package:brightpath_api/src/api/academic_enrollment_api.dart';
import 'package:brightpath_api/src/api/academic_structure_api.dart';
import 'package:brightpath_api/src/api/academic_timetable_api.dart';
import 'package:brightpath_api/src/api/activities_api.dart';
import 'package:brightpath_api/src/api/admin_api.dart';
import 'package:brightpath_api/src/api/admin_db_browser_api.dart';
import 'package:brightpath_api/src/api/admissions_api.dart';
import 'package:brightpath_api/src/api/advanced_analytics_api.dart';
import 'package:brightpath_api/src/api/alumni_api.dart';
import 'package:brightpath_api/src/api/analytics_api.dart';
import 'package:brightpath_api/src/api/app_api.dart';
import 'package:brightpath_api/src/api/assessments_api.dart';
import 'package:brightpath_api/src/api/assets_api.dart';
import 'package:brightpath_api/src/api/assignments_api.dart';
import 'package:brightpath_api/src/api/attendance_api.dart';
import 'package:brightpath_api/src/api/audit_api.dart';
import 'package:brightpath_api/src/api/auth_api.dart';
import 'package:brightpath_api/src/api/auth_otp_api.dart';
import 'package:brightpath_api/src/api/auth_roles_api.dart';
import 'package:brightpath_api/src/api/backup_api.dart';
import 'package:brightpath_api/src/api/billing_api.dart';
import 'package:brightpath_api/src/api/boarding_api.dart';
import 'package:brightpath_api/src/api/calendar_api.dart';
import 'package:brightpath_api/src/api/classes_api.dart';
import 'package:brightpath_api/src/api/clinic_visits_api.dart';
import 'package:brightpath_api/src/api/communication_api.dart';
import 'package:brightpath_api/src/api/consents_api.dart';
import 'package:brightpath_api/src/api/conversations_api.dart';
import 'package:brightpath_api/src/api/counseling_api.dart';
import 'package:brightpath_api/src/api/departments_api.dart';
import 'package:brightpath_api/src/api/disciplinary_api.dart';
import 'package:brightpath_api/src/api/documents_api.dart';
import 'package:brightpath_api/src/api/enrollments_api.dart';
import 'package:brightpath_api/src/api/enrolment_api.dart';
import 'package:brightpath_api/src/api/entitlements_api.dart';
import 'package:brightpath_api/src/api/events_api.dart';
import 'package:brightpath_api/src/api/exams_api.dart';
import 'package:brightpath_api/src/api/export_api.dart';
import 'package:brightpath_api/src/api/feature_flags_api.dart';
import 'package:brightpath_api/src/api/files_api.dart';
import 'package:brightpath_api/src/api/finance_api.dart';
import 'package:brightpath_api/src/api/finance_billing_api.dart';
import 'package:brightpath_api/src/api/financial_api.dart';
import 'package:brightpath_api/src/api/gdpr_api.dart';
import 'package:brightpath_api/src/api/grade_assessments_api.dart';
import 'package:brightpath_api/src/api/grades_api.dart';
import 'package:brightpath_api/src/api/guardians_api.dart';
import 'package:brightpath_api/src/api/hod_api.dart';
import 'package:brightpath_api/src/api/health_api.dart';
import 'package:brightpath_api/src/api/it_support_api.dart';
import 'package:brightpath_api/src/api/immunizations_api.dart';
import 'package:brightpath_api/src/api/imports_api.dart';
import 'package:brightpath_api/src/api/institution_api.dart';
import 'package:brightpath_api/src/api/institution_model_api.dart';
import 'package:brightpath_api/src/api/integrations_api.dart';
import 'package:brightpath_api/src/api/lms_api.dart';
import 'package:brightpath_api/src/api/lms_offline_api.dart';
import 'package:brightpath_api/src/api/lab_api.dart';
import 'package:brightpath_api/src/api/library_api.dart';
import 'package:brightpath_api/src/api/logs_api.dart';
import 'package:brightpath_api/src/api/maintenance_api.dart';
import 'package:brightpath_api/src/api/medical_records_api.dart';
import 'package:brightpath_api/src/api/message_preferences_api.dart';
import 'package:brightpath_api/src/api/messages_api.dart';
import 'package:brightpath_api/src/api/notifications_api.dart';
import 'package:brightpath_api/src/api/offline_api.dart';
import 'package:brightpath_api/src/api/onboarding_api.dart';
import 'package:brightpath_api/src/api/organization_api.dart';
import 'package:brightpath_api/src/api/owner_api.dart';
import 'package:brightpath_api/src/api/parents_api.dart';
import 'package:brightpath_api/src/api/passkeys_api.dart';
import 'package:brightpath_api/src/api/plan_templates_api.dart';
import 'package:brightpath_api/src/api/platform_admin_api.dart';
import 'package:brightpath_api/src/api/predictive_analytics_api.dart';
import 'package:brightpath_api/src/api/principal_api.dart';
import 'package:brightpath_api/src/api/queues_api.dart';
import 'package:brightpath_api/src/api/real_time_messages_api.dart';
import 'package:brightpath_api/src/api/recruitment_api.dart';
import 'package:brightpath_api/src/api/report_cards_api.dart';
import 'package:brightpath_api/src/api/report_datasets_api.dart';
import 'package:brightpath_api/src/api/reports_api.dart';
import 'package:brightpath_api/src/api/risk_analytics_api.dart';
import 'package:brightpath_api/src/api/rubrics_api.dart';
import 'package:brightpath_api/src/api/sms_api.dart';
import 'package:brightpath_api/src/api/search_api.dart';
import 'package:brightpath_api/src/api/security_api.dart';
import 'package:brightpath_api/src/api/security_ops_api.dart';
import 'package:brightpath_api/src/api/settings_api.dart';
import 'package:brightpath_api/src/api/staff_api.dart';
import 'package:brightpath_api/src/api/staff_leave_api.dart';
import 'package:brightpath_api/src/api/storage_api.dart';
import 'package:brightpath_api/src/api/students_api.dart';
import 'package:brightpath_api/src/api/subjects_api.dart';
import 'package:brightpath_api/src/api/sync_api.dart';
import 'package:brightpath_api/src/api/tvet_api.dart';
import 'package:brightpath_api/src/api/teacher_api.dart';
import 'package:brightpath_api/src/api/tertiary_academic_periods_api.dart';
import 'package:brightpath_api/src/api/tertiary_catalogue_api.dart';
import 'package:brightpath_api/src/api/tertiary_offerings_api.dart';
import 'package:brightpath_api/src/api/tertiary_registration_api.dart';
import 'package:brightpath_api/src/api/timetables_api.dart';
import 'package:brightpath_api/src/api/transport_api.dart';
import 'package:brightpath_api/src/api/university_api.dart';
import 'package:brightpath_api/src/api/user_roles_api.dart';
import 'package:brightpath_api/src/api/users_api.dart';
import 'package:brightpath_api/src/api/workflow_contract_api.dart';

class BrightpathApi {
  static const String basePath = r'http://localhost:3000';

  final Dio dio;
  final Serializers serializers;

  BrightpathApi({
    Dio? dio,
    Serializers? serializers,
    String? basePathOverride,
    List<Interceptor>? interceptors,
  }) : this.serializers = serializers ?? standardSerializers,
       this.dio =
           dio ??
           Dio(
             BaseOptions(
               baseUrl: basePathOverride ?? basePath,
               connectTimeout: const Duration(milliseconds: 5000),
               receiveTimeout: const Duration(milliseconds: 3000),
             ),
           ) {
    if (interceptors == null) {
      this.dio.interceptors.addAll([
        OAuthInterceptor(),
        BasicAuthInterceptor(),
        BearerAuthInterceptor(),
        ApiKeyAuthInterceptor(),
      ]);
    } else {
      this.dio.interceptors.addAll(interceptors);
    }
  }

  void setOAuthToken(String name, String token) {
    if (this.dio.interceptors.any((i) => i is OAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is OAuthInterceptor,
      ) as OAuthInterceptor).tokens[name] = token;
    }
  }

  void setBearerAuth(String name, String token) {
    if (this.dio.interceptors.any((i) => i is BearerAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BearerAuthInterceptor,
      ) as BearerAuthInterceptor).tokens[name] = token;
    }
  }

  void setBasicAuth(String name, String username, String password) {
    if (this.dio.interceptors.any((i) => i is BasicAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (i) => i is BasicAuthInterceptor,
      ) as BasicAuthInterceptor).authInfo[name] = BasicAuthInfo(
        username,
        password,
      );
    }
  }

  void setApiKey(String name, String apiKey) {
    if (this.dio.interceptors.any((i) => i is ApiKeyAuthInterceptor)) {
      (this.dio.interceptors.firstWhere(
        (element) => element is ApiKeyAuthInterceptor,
      ) as ApiKeyAuthInterceptor).apiKeys[name] = apiKey;
    }
  }

  /// Get AIApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AIApi getAIApi() {
    return AIApi(dio, serializers);
  }

  /// Get AcademicApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicApi getAcademicApi() {
    return AcademicApi(dio, serializers);
  }

  /// Get AcademicEnrollmentApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicEnrollmentApi getAcademicEnrollmentApi() {
    return AcademicEnrollmentApi(dio, serializers);
  }

  /// Get AcademicStructureApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicStructureApi getAcademicStructureApi() {
    return AcademicStructureApi(dio, serializers);
  }

  /// Get AcademicTimetableApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicTimetableApi getAcademicTimetableApi() {
    return AcademicTimetableApi(dio, serializers);
  }

  /// Get ActivitiesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ActivitiesApi getActivitiesApi() {
    return ActivitiesApi(dio, serializers);
  }

  /// Get AdminApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdminApi getAdminApi() {
    return AdminApi(dio, serializers);
  }

  /// Get AdminDBBrowserApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdminDBBrowserApi getAdminDBBrowserApi() {
    return AdminDBBrowserApi(dio, serializers);
  }

  /// Get AdmissionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdmissionsApi getAdmissionsApi() {
    return AdmissionsApi(dio, serializers);
  }

  /// Get AdvancedAnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdvancedAnalyticsApi getAdvancedAnalyticsApi() {
    return AdvancedAnalyticsApi(dio, serializers);
  }

  /// Get AlumniApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniApi getAlumniApi() {
    return AlumniApi(dio, serializers);
  }

  /// Get AnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AnalyticsApi getAnalyticsApi() {
    return AnalyticsApi(dio, serializers);
  }

  /// Get AppApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AppApi getAppApi() {
    return AppApi(dio, serializers);
  }

  /// Get AssessmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AssessmentsApi getAssessmentsApi() {
    return AssessmentsApi(dio, serializers);
  }

  /// Get AssetsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AssetsApi getAssetsApi() {
    return AssetsApi(dio, serializers);
  }

  /// Get AssignmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AssignmentsApi getAssignmentsApi() {
    return AssignmentsApi(dio, serializers);
  }

  /// Get AttendanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AttendanceApi getAttendanceApi() {
    return AttendanceApi(dio, serializers);
  }

  /// Get AuditApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuditApi getAuditApi() {
    return AuditApi(dio, serializers);
  }

  /// Get AuthApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthApi getAuthApi() {
    return AuthApi(dio, serializers);
  }

  /// Get AuthOTPApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthOTPApi getAuthOTPApi() {
    return AuthOTPApi(dio, serializers);
  }

  /// Get AuthRolesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthRolesApi getAuthRolesApi() {
    return AuthRolesApi(dio, serializers);
  }

  /// Get BackupApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  BackupApi getBackupApi() {
    return BackupApi(dio, serializers);
  }

  /// Get BillingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  BillingApi getBillingApi() {
    return BillingApi(dio, serializers);
  }

  /// Get BoardingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  BoardingApi getBoardingApi() {
    return BoardingApi(dio, serializers);
  }

  /// Get CalendarApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CalendarApi getCalendarApi() {
    return CalendarApi(dio, serializers);
  }

  /// Get ClassesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClassesApi getClassesApi() {
    return ClassesApi(dio, serializers);
  }

  /// Get ClinicVisitsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicVisitsApi getClinicVisitsApi() {
    return ClinicVisitsApi(dio, serializers);
  }

  /// Get CommunicationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CommunicationApi getCommunicationApi() {
    return CommunicationApi(dio, serializers);
  }

  /// Get ConsentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ConsentsApi getConsentsApi() {
    return ConsentsApi(dio, serializers);
  }

  /// Get ConversationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ConversationsApi getConversationsApi() {
    return ConversationsApi(dio, serializers);
  }

  /// Get CounselingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CounselingApi getCounselingApi() {
    return CounselingApi(dio, serializers);
  }

  /// Get DepartmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  DepartmentsApi getDepartmentsApi() {
    return DepartmentsApi(dio, serializers);
  }

  /// Get DisciplinaryApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  DisciplinaryApi getDisciplinaryApi() {
    return DisciplinaryApi(dio, serializers);
  }

  /// Get DocumentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  DocumentsApi getDocumentsApi() {
    return DocumentsApi(dio, serializers);
  }

  /// Get EnrollmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EnrollmentsApi getEnrollmentsApi() {
    return EnrollmentsApi(dio, serializers);
  }

  /// Get EnrolmentApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EnrolmentApi getEnrolmentApi() {
    return EnrolmentApi(dio, serializers);
  }

  /// Get EntitlementsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EntitlementsApi getEntitlementsApi() {
    return EntitlementsApi(dio, serializers);
  }

  /// Get EventsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EventsApi getEventsApi() {
    return EventsApi(dio, serializers);
  }

  /// Get ExamsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ExamsApi getExamsApi() {
    return ExamsApi(dio, serializers);
  }

  /// Get ExportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ExportApi getExportApi() {
    return ExportApi(dio, serializers);
  }

  /// Get FeatureFlagsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FeatureFlagsApi getFeatureFlagsApi() {
    return FeatureFlagsApi(dio, serializers);
  }

  /// Get FilesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FilesApi getFilesApi() {
    return FilesApi(dio, serializers);
  }

  /// Get FinanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceApi getFinanceApi() {
    return FinanceApi(dio, serializers);
  }

  /// Get FinanceBillingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceBillingApi getFinanceBillingApi() {
    return FinanceBillingApi(dio, serializers);
  }

  /// Get FinancialApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinancialApi getFinancialApi() {
    return FinancialApi(dio, serializers);
  }

  /// Get GDPRApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  GDPRApi getGDPRApi() {
    return GDPRApi(dio, serializers);
  }

  /// Get GradeAssessmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  GradeAssessmentsApi getGradeAssessmentsApi() {
    return GradeAssessmentsApi(dio, serializers);
  }

  /// Get GradesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  GradesApi getGradesApi() {
    return GradesApi(dio, serializers);
  }

  /// Get GuardiansApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  GuardiansApi getGuardiansApi() {
    return GuardiansApi(dio, serializers);
  }

  /// Get HODApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  HODApi getHODApi() {
    return HODApi(dio, serializers);
  }

  /// Get HealthApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  HealthApi getHealthApi() {
    return HealthApi(dio, serializers);
  }

  /// Get ITSupportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ITSupportApi getITSupportApi() {
    return ITSupportApi(dio, serializers);
  }

  /// Get ImmunizationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ImmunizationsApi getImmunizationsApi() {
    return ImmunizationsApi(dio, serializers);
  }

  /// Get ImportsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ImportsApi getImportsApi() {
    return ImportsApi(dio, serializers);
  }

  /// Get InstitutionApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  InstitutionApi getInstitutionApi() {
    return InstitutionApi(dio, serializers);
  }

  /// Get InstitutionModelApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  InstitutionModelApi getInstitutionModelApi() {
    return InstitutionModelApi(dio, serializers);
  }

  /// Get IntegrationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  IntegrationsApi getIntegrationsApi() {
    return IntegrationsApi(dio, serializers);
  }

  /// Get LMSApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSApi getLMSApi() {
    return LMSApi(dio, serializers);
  }

  /// Get LMSOfflineApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSOfflineApi getLMSOfflineApi() {
    return LMSOfflineApi(dio, serializers);
  }

  /// Get LabApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LabApi getLabApi() {
    return LabApi(dio, serializers);
  }

  /// Get LibraryApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LibraryApi getLibraryApi() {
    return LibraryApi(dio, serializers);
  }

  /// Get LogsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LogsApi getLogsApi() {
    return LogsApi(dio, serializers);
  }

  /// Get MaintenanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MaintenanceApi getMaintenanceApi() {
    return MaintenanceApi(dio, serializers);
  }

  /// Get MedicalRecordsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MedicalRecordsApi getMedicalRecordsApi() {
    return MedicalRecordsApi(dio, serializers);
  }

  /// Get MessagePreferencesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MessagePreferencesApi getMessagePreferencesApi() {
    return MessagePreferencesApi(dio, serializers);
  }

  /// Get MessagesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MessagesApi getMessagesApi() {
    return MessagesApi(dio, serializers);
  }

  /// Get NotificationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  NotificationsApi getNotificationsApi() {
    return NotificationsApi(dio, serializers);
  }

  /// Get OfflineApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OfflineApi getOfflineApi() {
    return OfflineApi(dio, serializers);
  }

  /// Get OnboardingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OnboardingApi getOnboardingApi() {
    return OnboardingApi(dio, serializers);
  }

  /// Get OrganizationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationApi getOrganizationApi() {
    return OrganizationApi(dio, serializers);
  }

  /// Get OwnerApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OwnerApi getOwnerApi() {
    return OwnerApi(dio, serializers);
  }

  /// Get ParentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ParentsApi getParentsApi() {
    return ParentsApi(dio, serializers);
  }

  /// Get PasskeysApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PasskeysApi getPasskeysApi() {
    return PasskeysApi(dio, serializers);
  }

  /// Get PlanTemplatesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlanTemplatesApi getPlanTemplatesApi() {
    return PlanTemplatesApi(dio, serializers);
  }

  /// Get PlatformAdminApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformAdminApi getPlatformAdminApi() {
    return PlatformAdminApi(dio, serializers);
  }

  /// Get PredictiveAnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PredictiveAnalyticsApi getPredictiveAnalyticsApi() {
    return PredictiveAnalyticsApi(dio, serializers);
  }

  /// Get PrincipalApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PrincipalApi getPrincipalApi() {
    return PrincipalApi(dio, serializers);
  }

  /// Get QueuesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  QueuesApi getQueuesApi() {
    return QueuesApi(dio, serializers);
  }

  /// Get RealTimeMessagesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RealTimeMessagesApi getRealTimeMessagesApi() {
    return RealTimeMessagesApi(dio, serializers);
  }

  /// Get RecruitmentApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RecruitmentApi getRecruitmentApi() {
    return RecruitmentApi(dio, serializers);
  }

  /// Get ReportCardsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportCardsApi getReportCardsApi() {
    return ReportCardsApi(dio, serializers);
  }

  /// Get ReportDatasetsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportDatasetsApi getReportDatasetsApi() {
    return ReportDatasetsApi(dio, serializers);
  }

  /// Get ReportsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportsApi getReportsApi() {
    return ReportsApi(dio, serializers);
  }

  /// Get RiskAnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RiskAnalyticsApi getRiskAnalyticsApi() {
    return RiskAnalyticsApi(dio, serializers);
  }

  /// Get RubricsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RubricsApi getRubricsApi() {
    return RubricsApi(dio, serializers);
  }

  /// Get SMSApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SMSApi getSMSApi() {
    return SMSApi(dio, serializers);
  }

  /// Get SearchApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SearchApi getSearchApi() {
    return SearchApi(dio, serializers);
  }

  /// Get SecurityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SecurityApi getSecurityApi() {
    return SecurityApi(dio, serializers);
  }

  /// Get SecurityOpsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SecurityOpsApi getSecurityOpsApi() {
    return SecurityOpsApi(dio, serializers);
  }

  /// Get SettingsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SettingsApi getSettingsApi() {
    return SettingsApi(dio, serializers);
  }

  /// Get StaffApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  StaffApi getStaffApi() {
    return StaffApi(dio, serializers);
  }

  /// Get StaffLeaveApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  StaffLeaveApi getStaffLeaveApi() {
    return StaffLeaveApi(dio, serializers);
  }

  /// Get StorageApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  StorageApi getStorageApi() {
    return StorageApi(dio, serializers);
  }

  /// Get StudentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  StudentsApi getStudentsApi() {
    return StudentsApi(dio, serializers);
  }

  /// Get SubjectsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubjectsApi getSubjectsApi() {
    return SubjectsApi(dio, serializers);
  }

  /// Get SyncApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SyncApi getSyncApi() {
    return SyncApi(dio, serializers);
  }

  /// Get TVETApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TVETApi getTVETApi() {
    return TVETApi(dio, serializers);
  }

  /// Get TeacherApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TeacherApi getTeacherApi() {
    return TeacherApi(dio, serializers);
  }

  /// Get TertiaryAcademicPeriodsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryAcademicPeriodsApi getTertiaryAcademicPeriodsApi() {
    return TertiaryAcademicPeriodsApi(dio, serializers);
  }

  /// Get TertiaryCatalogueApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryCatalogueApi getTertiaryCatalogueApi() {
    return TertiaryCatalogueApi(dio, serializers);
  }

  /// Get TertiaryOfferingsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryOfferingsApi getTertiaryOfferingsApi() {
    return TertiaryOfferingsApi(dio, serializers);
  }

  /// Get TertiaryRegistrationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryRegistrationApi getTertiaryRegistrationApi() {
    return TertiaryRegistrationApi(dio, serializers);
  }

  /// Get TimetablesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TimetablesApi getTimetablesApi() {
    return TimetablesApi(dio, serializers);
  }

  /// Get TransportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TransportApi getTransportApi() {
    return TransportApi(dio, serializers);
  }

  /// Get UniversityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityApi getUniversityApi() {
    return UniversityApi(dio, serializers);
  }

  /// Get UserRolesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UserRolesApi getUserRolesApi() {
    return UserRolesApi(dio, serializers);
  }

  /// Get UsersApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UsersApi getUsersApi() {
    return UsersApi(dio, serializers);
  }

  /// Get WorkflowContractApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  WorkflowContractApi getWorkflowContractApi() {
    return WorkflowContractApi(dio, serializers);
  }
}
