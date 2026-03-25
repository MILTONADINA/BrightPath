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
import 'package:brightpath_api/src/api/activities_api.dart';
import 'package:brightpath_api/src/api/admin_api.dart';
import 'package:brightpath_api/src/api/advanced_analytics_api.dart';
import 'package:brightpath_api/src/api/alumni_api.dart';
import 'package:brightpath_api/src/api/analytics_api.dart';
import 'package:brightpath_api/src/api/assessments_api.dart';
import 'package:brightpath_api/src/api/assets_api.dart';
import 'package:brightpath_api/src/api/assignments_api.dart';
import 'package:brightpath_api/src/api/attendance_api.dart';
import 'package:brightpath_api/src/api/auth_api.dart';
import 'package:brightpath_api/src/api/auth_roles_api.dart';
import 'package:brightpath_api/src/api/boarding_api.dart';
import 'package:brightpath_api/src/api/calendar_api.dart';
import 'package:brightpath_api/src/api/classes_api.dart';
import 'package:brightpath_api/src/api/communication_api.dart';
import 'package:brightpath_api/src/api/consents_api.dart';
import 'package:brightpath_api/src/api/departments_api.dart';
import 'package:brightpath_api/src/api/disciplinary_api.dart';
import 'package:brightpath_api/src/api/enrollments_api.dart';
import 'package:brightpath_api/src/api/entitlements_api.dart';
import 'package:brightpath_api/src/api/exams_api.dart';
import 'package:brightpath_api/src/api/export_api.dart';
import 'package:brightpath_api/src/api/finance_api.dart';
import 'package:brightpath_api/src/api/finance_billing_api.dart';
import 'package:brightpath_api/src/api/financial_api.dart';
import 'package:brightpath_api/src/api/gdpr_api.dart';
import 'package:brightpath_api/src/api/grades_api.dart';
import 'package:brightpath_api/src/api/guardians_api.dart';
import 'package:brightpath_api/src/api/hod_api.dart';
import 'package:brightpath_api/src/api/health_api.dart';
import 'package:brightpath_api/src/api/it_support_api.dart';
import 'package:brightpath_api/src/api/institution_api.dart';
import 'package:brightpath_api/src/api/integrations_api.dart';
import 'package:brightpath_api/src/api/lms_api.dart';
import 'package:brightpath_api/src/api/lab_api.dart';
import 'package:brightpath_api/src/api/library_api.dart';
import 'package:brightpath_api/src/api/logs_api.dart';
import 'package:brightpath_api/src/api/medical_records_api.dart';
import 'package:brightpath_api/src/api/notifications_api.dart';
import 'package:brightpath_api/src/api/onboarding_api.dart';
import 'package:brightpath_api/src/api/organization_api.dart';
import 'package:brightpath_api/src/api/owner_api.dart';
import 'package:brightpath_api/src/api/parents_api.dart';
import 'package:brightpath_api/src/api/plan_templates_api.dart';
import 'package:brightpath_api/src/api/platform_admin_api.dart';
import 'package:brightpath_api/src/api/report_cards_api.dart';
import 'package:brightpath_api/src/api/sms_api.dart';
import 'package:brightpath_api/src/api/search_api.dart';
import 'package:brightpath_api/src/api/security_api.dart';
import 'package:brightpath_api/src/api/settings_api.dart';
import 'package:brightpath_api/src/api/staff_api.dart';
import 'package:brightpath_api/src/api/staff_leave_api.dart';
import 'package:brightpath_api/src/api/students_api.dart';
import 'package:brightpath_api/src/api/subjects_api.dart';
import 'package:brightpath_api/src/api/sync_api.dart';
import 'package:brightpath_api/src/api/tvet_api.dart';
import 'package:brightpath_api/src/api/teacher_api.dart';
import 'package:brightpath_api/src/api/timetables_api.dart';
import 'package:brightpath_api/src/api/transport_api.dart';
import 'package:brightpath_api/src/api/university_api.dart';
import 'package:brightpath_api/src/api/users_api.dart';

class BrightpathApi {
  static const String basePath = r'http://localhost:3000';

  final Dio dio;
  final Serializers serializers;

  BrightpathApi({
    Dio? dio,
    Serializers? serializers,
    String? basePathOverride,
    List<Interceptor>? interceptors,
  })  : this.serializers = serializers ?? standardSerializers,
        this.dio = dio ??
            Dio(BaseOptions(
              baseUrl: basePathOverride ?? basePath,
              connectTimeout: const Duration(milliseconds: 5000),
              receiveTimeout: const Duration(milliseconds: 3000),
            )) {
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
      (this.dio.interceptors.firstWhere((i) => i is OAuthInterceptor) as OAuthInterceptor).tokens[name] = token;
    }
  }

  void setBearerAuth(String name, String token) {
    if (this.dio.interceptors.any((i) => i is BearerAuthInterceptor)) {
      (this.dio.interceptors.firstWhere((i) => i is BearerAuthInterceptor) as BearerAuthInterceptor).tokens[name] = token;
    }
  }

  void setBasicAuth(String name, String username, String password) {
    if (this.dio.interceptors.any((i) => i is BasicAuthInterceptor)) {
      (this.dio.interceptors.firstWhere((i) => i is BasicAuthInterceptor) as BasicAuthInterceptor).authInfo[name] = BasicAuthInfo(username, password);
    }
  }

  void setApiKey(String name, String apiKey) {
    if (this.dio.interceptors.any((i) => i is ApiKeyAuthInterceptor)) {
      (this.dio.interceptors.firstWhere((element) => element is ApiKeyAuthInterceptor) as ApiKeyAuthInterceptor).apiKeys[name] = apiKey;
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

  /// Get AuthApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthApi getAuthApi() {
    return AuthApi(dio, serializers);
  }

  /// Get AuthRolesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthRolesApi getAuthRolesApi() {
    return AuthRolesApi(dio, serializers);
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

  /// Get EnrollmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EnrollmentsApi getEnrollmentsApi() {
    return EnrollmentsApi(dio, serializers);
  }

  /// Get EntitlementsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EntitlementsApi getEntitlementsApi() {
    return EntitlementsApi(dio, serializers);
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

  /// Get InstitutionApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  InstitutionApi getInstitutionApi() {
    return InstitutionApi(dio, serializers);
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

  /// Get MedicalRecordsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  MedicalRecordsApi getMedicalRecordsApi() {
    return MedicalRecordsApi(dio, serializers);
  }

  /// Get NotificationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  NotificationsApi getNotificationsApi() {
    return NotificationsApi(dio, serializers);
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

  /// Get ReportCardsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportCardsApi getReportCardsApi() {
    return ReportCardsApi(dio, serializers);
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

  /// Get UsersApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UsersApi getUsersApi() {
    return UsersApi(dio, serializers);
  }
}
