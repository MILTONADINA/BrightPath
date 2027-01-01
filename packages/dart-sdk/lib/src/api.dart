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
import 'package:brightpath_api/src/api/api_replay_api.dart';
import 'package:brightpath_api/src/api/academic_api.dart';
import 'package:brightpath_api/src/api/academic_enrollment_api.dart';
import 'package:brightpath_api/src/api/academic_programmes_api.dart';
import 'package:brightpath_api/src/api/academic_publication_api.dart';
import 'package:brightpath_api/src/api/academic_structure_api.dart';
import 'package:brightpath_api/src/api/academic_timetable_api.dart';
import 'package:brightpath_api/src/api/academic_versions_api.dart';
import 'package:brightpath_api/src/api/access_administration_api.dart';
import 'package:brightpath_api/src/api/access_duty_rules_api.dart';
import 'package:brightpath_api/src/api/access_grants_api.dart';
import 'package:brightpath_api/src/api/access_named_approvers_api.dart';
import 'package:brightpath_api/src/api/access_role_grants_api.dart';
import 'package:brightpath_api/src/api/access_school_capability_grants_api.dart';
import 'package:brightpath_api/src/api/activities_api.dart';
import 'package:brightpath_api/src/api/admin_api.dart';
import 'package:brightpath_api/src/api/admin_db_browser_api.dart';
import 'package:brightpath_api/src/api/admissions_api.dart';
import 'package:brightpath_api/src/api/admissions_policy_set_up_api.dart';
import 'package:brightpath_api/src/api/advanced_analytics_api.dart';
import 'package:brightpath_api/src/api/aid_api.dart';
import 'package:brightpath_api/src/api/alumni_api.dart';
import 'package:brightpath_api/src/api/alumni_contributions_api.dart';
import 'package:brightpath_api/src/api/alumni_directory_api.dart';
import 'package:brightpath_api/src/api/alumni_event_operations_api.dart';
import 'package:brightpath_api/src/api/alumni_events_api.dart';
import 'package:brightpath_api/src/api/alumni_mentorship_api.dart';
import 'package:brightpath_api/src/api/alumni_onboarding_api.dart';
import 'package:brightpath_api/src/api/alumni_outcomes_api.dart';
import 'package:brightpath_api/src/api/alumni_success_stories_api.dart';
import 'package:brightpath_api/src/api/analytics_api.dart';
import 'package:brightpath_api/src/api/announcements_api.dart';
import 'package:brightpath_api/src/api/app_api.dart';
import 'package:brightpath_api/src/api/assessments_api.dart';
import 'package:brightpath_api/src/api/asset_journeys_api.dart';
import 'package:brightpath_api/src/api/assets_api.dart';
import 'package:brightpath_api/src/api/assignments_api.dart';
import 'package:brightpath_api/src/api/attendance_api.dart';
import 'package:brightpath_api/src/api/attendance_exports_api.dart';
import 'package:brightpath_api/src/api/attendance_projections_api.dart';
import 'package:brightpath_api/src/api/audit_api.dart';
import 'package:brightpath_api/src/api/auth_api.dart';
import 'package:brightpath_api/src/api/auth_ceremonies_api.dart';
import 'package:brightpath_api/src/api/auth_otp_api.dart';
import 'package:brightpath_api/src/api/auth_roles_api.dart';
import 'package:brightpath_api/src/api/backup_api.dart';
import 'package:brightpath_api/src/api/billing_api.dart';
import 'package:brightpath_api/src/api/boarding_api.dart';
import 'package:brightpath_api/src/api/calendar_api.dart';
import 'package:brightpath_api/src/api/capabilities_api.dart';
import 'package:brightpath_api/src/api/classes_api.dart';
import 'package:brightpath_api/src/api/clinic_visits_api.dart';
import 'package:brightpath_api/src/api/clinical_api.dart';
import 'package:brightpath_api/src/api/clinical_billing_api.dart';
import 'package:brightpath_api/src/api/clinical_emergency_api.dart';
import 'package:brightpath_api/src/api/clinical_encounters_api.dart';
import 'package:brightpath_api/src/api/clinical_medication_api.dart';
import 'package:brightpath_api/src/api/clinical_referrals_api.dart';
import 'package:brightpath_api/src/api/clinical_screening_api.dart';
import 'package:brightpath_api/src/api/cohort_exports_api.dart';
import 'package:brightpath_api/src/api/cohort_profiles_api.dart';
import 'package:brightpath_api/src/api/communication_api.dart';
import 'package:brightpath_api/src/api/consents_api.dart';
import 'package:brightpath_api/src/api/conversations_api.dart';
import 'package:brightpath_api/src/api/counseling_api.dart';
import 'package:brightpath_api/src/api/departments_api.dart';
import 'package:brightpath_api/src/api/diagnostics_api.dart';
import 'package:brightpath_api/src/api/disciplinary_api.dart';
import 'package:brightpath_api/src/api/documents_api.dart';
import 'package:brightpath_api/src/api/enrollments_api.dart';
import 'package:brightpath_api/src/api/enrolment_api.dart';
import 'package:brightpath_api/src/api/enrolment_batches_api.dart';
import 'package:brightpath_api/src/api/entitlements_api.dart';
import 'package:brightpath_api/src/api/events_api.dart';
import 'package:brightpath_api/src/api/exams_api.dart';
import 'package:brightpath_api/src/api/export_api.dart';
import 'package:brightpath_api/src/api/feature_flags_api.dart';
import 'package:brightpath_api/src/api/files_api.dart';
import 'package:brightpath_api/src/api/files_lifecycle_api.dart';
import 'package:brightpath_api/src/api/finance_api.dart';
import 'package:brightpath_api/src/api/finance_adjustments_api.dart';
import 'package:brightpath_api/src/api/finance_billing_api.dart';
import 'package:brightpath_api/src/api/finance_provider_operations_api.dart';
import 'package:brightpath_api/src/api/finance_restricted_funds_api.dart';
import 'package:brightpath_api/src/api/financial_api.dart';
import 'package:brightpath_api/src/api/gdpr_api.dart';
import 'package:brightpath_api/src/api/governed_records_api.dart';
import 'package:brightpath_api/src/api/grade_assessments_api.dart';
import 'package:brightpath_api/src/api/grades_api.dart';
import 'package:brightpath_api/src/api/guardians_api.dart';
import 'package:brightpath_api/src/api/hod_api.dart';
import 'package:brightpath_api/src/api/hr_employment_api.dart';
import 'package:brightpath_api/src/api/health_api.dart';
import 'package:brightpath_api/src/api/ict_support_api.dart';
import 'package:brightpath_api/src/api/it_support_api.dart';
import 'package:brightpath_api/src/api/it_support_integration_changes_api.dart';
import 'package:brightpath_api/src/api/it_support_services_api.dart';
import 'package:brightpath_api/src/api/identity_api.dart';
import 'package:brightpath_api/src/api/immunizations_api.dart';
import 'package:brightpath_api/src/api/imports_api.dart';
import 'package:brightpath_api/src/api/institution_api.dart';
import 'package:brightpath_api/src/api/institution_model_api.dart';
import 'package:brightpath_api/src/api/institution_rules_programmes_api.dart';
import 'package:brightpath_api/src/api/institution_rules_tvet_authorities_api.dart';
import 'package:brightpath_api/src/api/integrations_api.dart';
import 'package:brightpath_api/src/api/integrations_video_api.dart';
import 'package:brightpath_api/src/api/issued_documents_api.dart';
import 'package:brightpath_api/src/api/lms_api.dart';
import 'package:brightpath_api/src/api/lms_access_api.dart';
import 'package:brightpath_api/src/api/lms_discussion_api.dart';
import 'package:brightpath_api/src/api/lms_governance_api.dart';
import 'package:brightpath_api/src/api/lms_governed_records_api.dart';
import 'package:brightpath_api/src/api/lms_offline_api.dart';
import 'package:brightpath_api/src/api/lms_quiz_journey_api.dart';
import 'package:brightpath_api/src/api/lms_quizzes_api.dart';
import 'package:brightpath_api/src/api/lms_unlocking_api.dart';
import 'package:brightpath_api/src/api/lms_video_api.dart';
import 'package:brightpath_api/src/api/lms_video_recording_api.dart';
import 'package:brightpath_api/src/api/lab_api.dart';
import 'package:brightpath_api/src/api/learner_batches_api.dart';
import 'package:brightpath_api/src/api/learner_membership_api.dart';
import 'package:brightpath_api/src/api/learner_records_api.dart';
import 'package:brightpath_api/src/api/library_api.dart';
import 'package:brightpath_api/src/api/locale_policy_api.dart';
import 'package:brightpath_api/src/api/logs_api.dart';
import 'package:brightpath_api/src/api/maintenance_api.dart';
import 'package:brightpath_api/src/api/medical_records_api.dart';
import 'package:brightpath_api/src/api/message_preferences_api.dart';
import 'package:brightpath_api/src/api/messages_api.dart';
import 'package:brightpath_api/src/api/notifications_api.dart';
import 'package:brightpath_api/src/api/offline_api.dart';
import 'package:brightpath_api/src/api/offline_boundaries_api.dart';
import 'package:brightpath_api/src/api/onboarding_api.dart';
import 'package:brightpath_api/src/api/operations_evidence_api.dart';
import 'package:brightpath_api/src/api/organization_api.dart';
import 'package:brightpath_api/src/api/organization_authority_api.dart';
import 'package:brightpath_api/src/api/organization_institutions_api.dart';
import 'package:brightpath_api/src/api/owner_api.dart';
import 'package:brightpath_api/src/api/parents_api.dart';
import 'package:brightpath_api/src/api/passkeys_api.dart';
import 'package:brightpath_api/src/api/payroll_api.dart';
import 'package:brightpath_api/src/api/plan_templates_api.dart';
import 'package:brightpath_api/src/api/platform_api.dart';
import 'package:brightpath_api/src/api/platform_admin_api.dart';
import 'package:brightpath_api/src/api/platform_job_schedules_api.dart';
import 'package:brightpath_api/src/api/platform_pricing_api.dart';
import 'package:brightpath_api/src/api/platform_privacy_incidents_api.dart';
import 'package:brightpath_api/src/api/platform_release_api.dart';
import 'package:brightpath_api/src/api/platform_release_activation_api.dart';
import 'package:brightpath_api/src/api/platform_subscriptions_api.dart';
import 'package:brightpath_api/src/api/predictive_analytics_api.dart';
import 'package:brightpath_api/src/api/principal_api.dart';
import 'package:brightpath_api/src/api/privacy_api.dart';
import 'package:brightpath_api/src/api/provider_callbacks_api.dart';
import 'package:brightpath_api/src/api/provider_data_exchange_api.dart';
import 'package:brightpath_api/src/api/provider_operation_decisions_api.dart';
import 'package:brightpath_api/src/api/queues_api.dart';
import 'package:brightpath_api/src/api/real_time_messages_api.dart';
import 'package:brightpath_api/src/api/recognition_api.dart';
import 'package:brightpath_api/src/api/record_boundaries_messages_api.dart';
import 'package:brightpath_api/src/api/recruitment_api.dart';
import 'package:brightpath_api/src/api/release_authority_api.dart';
import 'package:brightpath_api/src/api/release_control_api.dart';
import 'package:brightpath_api/src/api/report_card_deliveries_api.dart';
import 'package:brightpath_api/src/api/report_card_issues_api.dart';
import 'package:brightpath_api/src/api/report_cards_api.dart';
import 'package:brightpath_api/src/api/report_datasets_api.dart';
import 'package:brightpath_api/src/api/reports_api.dart';
import 'package:brightpath_api/src/api/risk_analytics_api.dart';
import 'package:brightpath_api/src/api/rubrics_api.dart';
import 'package:brightpath_api/src/api/sms_api.dart';
import 'package:brightpath_api/src/api/search_api.dart';
import 'package:brightpath_api/src/api/security_api.dart';
import 'package:brightpath_api/src/api/security_keys_and_supply_chain_api.dart';
import 'package:brightpath_api/src/api/security_ops_api.dart';
import 'package:brightpath_api/src/api/settings_api.dart';
import 'package:brightpath_api/src/api/settings_country_profiles_api.dart';
import 'package:brightpath_api/src/api/staff_api.dart';
import 'package:brightpath_api/src/api/staff_leave_api.dart';
import 'package:brightpath_api/src/api/staff_work_and_leave_api.dart';
import 'package:brightpath_api/src/api/storage_api.dart';
import 'package:brightpath_api/src/api/students_api.dart';
import 'package:brightpath_api/src/api/subject_catalogue_api.dart';
import 'package:brightpath_api/src/api/subject_options_api.dart';
import 'package:brightpath_api/src/api/subjects_api.dart';
import 'package:brightpath_api/src/api/subscription_api.dart';
import 'package:brightpath_api/src/api/subscription_policies_api.dart';
import 'package:brightpath_api/src/api/support_api.dart';
import 'package:brightpath_api/src/api/sync_api.dart';
import 'package:brightpath_api/src/api/tvet_api.dart';
import 'package:brightpath_api/src/api/teacher_api.dart';
import 'package:brightpath_api/src/api/tenancy_lifecycle_api.dart';
import 'package:brightpath_api/src/api/tertiary_api.dart';
import 'package:brightpath_api/src/api/tertiary_academic_periods_api.dart';
import 'package:brightpath_api/src/api/tertiary_attendance_api.dart';
import 'package:brightpath_api/src/api/tertiary_attendance_decisions_api.dart';
import 'package:brightpath_api/src/api/tertiary_catalogue_api.dart';
import 'package:brightpath_api/src/api/tertiary_offerings_api.dart';
import 'package:brightpath_api/src/api/tertiary_registration_api.dart';
import 'package:brightpath_api/src/api/tertiary_registration_rules_api.dart';
import 'package:brightpath_api/src/api/timetable_versions_api.dart';
import 'package:brightpath_api/src/api/timetables_api.dart';
import 'package:brightpath_api/src/api/transport_api.dart';
import 'package:brightpath_api/src/api/transport_handover_authorities_api.dart';
import 'package:brightpath_api/src/api/university_api.dart';
import 'package:brightpath_api/src/api/university_appointments_api.dart';
import 'package:brightpath_api/src/api/university_course_catalogue_api.dart';
import 'package:brightpath_api/src/api/university_professional_registration_preparation_api.dart';
import 'package:brightpath_api/src/api/university_research_panel_and_capability_decisions_api.dart';
import 'package:brightpath_api/src/api/university_research_policy_lifecycles_api.dart';
import 'package:brightpath_api/src/api/university_structure_versions_api.dart';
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
      (this.dio.interceptors.firstWhere((i) => i is OAuthInterceptor)
              as OAuthInterceptor)
          .tokens[name] = token;
    }
  }

  void setBearerAuth(String name, String token) {
    if (this.dio.interceptors.any((i) => i is BearerAuthInterceptor)) {
      (this.dio.interceptors.firstWhere((i) => i is BearerAuthInterceptor)
              as BearerAuthInterceptor)
          .tokens[name] = token;
    }
  }

  void setBasicAuth(String name, String username, String password) {
    if (this.dio.interceptors.any((i) => i is BasicAuthInterceptor)) {
      (this.dio.interceptors.firstWhere((i) => i is BasicAuthInterceptor)
              as BasicAuthInterceptor)
          .authInfo[name] = BasicAuthInfo(username, password);
    }
  }

  void setApiKey(String name, String apiKey) {
    if (this.dio.interceptors.any((i) => i is ApiKeyAuthInterceptor)) {
      (this
                  .dio
                  .interceptors
                  .firstWhere((element) => element is ApiKeyAuthInterceptor)
              as ApiKeyAuthInterceptor)
          .apiKeys[name] = apiKey;
    }
  }

  /// Get AIApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AIApi getAIApi() {
    return AIApi(dio, serializers);
  }

  /// Get APIReplayApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  APIReplayApi getAPIReplayApi() {
    return APIReplayApi(dio, serializers);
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

  /// Get AcademicProgrammesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicProgrammesApi getAcademicProgrammesApi() {
    return AcademicProgrammesApi(dio, serializers);
  }

  /// Get AcademicPublicationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicPublicationApi getAcademicPublicationApi() {
    return AcademicPublicationApi(dio, serializers);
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

  /// Get AcademicVersionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AcademicVersionsApi getAcademicVersionsApi() {
    return AcademicVersionsApi(dio, serializers);
  }

  /// Get AccessAdministrationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessAdministrationApi getAccessAdministrationApi() {
    return AccessAdministrationApi(dio, serializers);
  }

  /// Get AccessDutyRulesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessDutyRulesApi getAccessDutyRulesApi() {
    return AccessDutyRulesApi(dio, serializers);
  }

  /// Get AccessGrantsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessGrantsApi getAccessGrantsApi() {
    return AccessGrantsApi(dio, serializers);
  }

  /// Get AccessNamedApproversApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessNamedApproversApi getAccessNamedApproversApi() {
    return AccessNamedApproversApi(dio, serializers);
  }

  /// Get AccessRoleGrantsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessRoleGrantsApi getAccessRoleGrantsApi() {
    return AccessRoleGrantsApi(dio, serializers);
  }

  /// Get AccessSchoolCapabilityGrantsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AccessSchoolCapabilityGrantsApi getAccessSchoolCapabilityGrantsApi() {
    return AccessSchoolCapabilityGrantsApi(dio, serializers);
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

  /// Get AdmissionsPolicySetUpApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdmissionsPolicySetUpApi getAdmissionsPolicySetUpApi() {
    return AdmissionsPolicySetUpApi(dio, serializers);
  }

  /// Get AdvancedAnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AdvancedAnalyticsApi getAdvancedAnalyticsApi() {
    return AdvancedAnalyticsApi(dio, serializers);
  }

  /// Get AidApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AidApi getAidApi() {
    return AidApi(dio, serializers);
  }

  /// Get AlumniApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniApi getAlumniApi() {
    return AlumniApi(dio, serializers);
  }

  /// Get AlumniContributionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniContributionsApi getAlumniContributionsApi() {
    return AlumniContributionsApi(dio, serializers);
  }

  /// Get AlumniDirectoryApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniDirectoryApi getAlumniDirectoryApi() {
    return AlumniDirectoryApi(dio, serializers);
  }

  /// Get AlumniEventOperationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniEventOperationsApi getAlumniEventOperationsApi() {
    return AlumniEventOperationsApi(dio, serializers);
  }

  /// Get AlumniEventsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniEventsApi getAlumniEventsApi() {
    return AlumniEventsApi(dio, serializers);
  }

  /// Get AlumniMentorshipApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniMentorshipApi getAlumniMentorshipApi() {
    return AlumniMentorshipApi(dio, serializers);
  }

  /// Get AlumniOnboardingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniOnboardingApi getAlumniOnboardingApi() {
    return AlumniOnboardingApi(dio, serializers);
  }

  /// Get AlumniOutcomesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniOutcomesApi getAlumniOutcomesApi() {
    return AlumniOutcomesApi(dio, serializers);
  }

  /// Get AlumniSuccessStoriesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AlumniSuccessStoriesApi getAlumniSuccessStoriesApi() {
    return AlumniSuccessStoriesApi(dio, serializers);
  }

  /// Get AnalyticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AnalyticsApi getAnalyticsApi() {
    return AnalyticsApi(dio, serializers);
  }

  /// Get AnnouncementsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AnnouncementsApi getAnnouncementsApi() {
    return AnnouncementsApi(dio, serializers);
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

  /// Get AssetJourneysApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AssetJourneysApi getAssetJourneysApi() {
    return AssetJourneysApi(dio, serializers);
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

  /// Get AttendanceExportsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AttendanceExportsApi getAttendanceExportsApi() {
    return AttendanceExportsApi(dio, serializers);
  }

  /// Get AttendanceProjectionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AttendanceProjectionsApi getAttendanceProjectionsApi() {
    return AttendanceProjectionsApi(dio, serializers);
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

  /// Get AuthCeremoniesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  AuthCeremoniesApi getAuthCeremoniesApi() {
    return AuthCeremoniesApi(dio, serializers);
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

  /// Get CapabilitiesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CapabilitiesApi getCapabilitiesApi() {
    return CapabilitiesApi(dio, serializers);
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

  /// Get ClinicalApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalApi getClinicalApi() {
    return ClinicalApi(dio, serializers);
  }

  /// Get ClinicalBillingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalBillingApi getClinicalBillingApi() {
    return ClinicalBillingApi(dio, serializers);
  }

  /// Get ClinicalEmergencyApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalEmergencyApi getClinicalEmergencyApi() {
    return ClinicalEmergencyApi(dio, serializers);
  }

  /// Get ClinicalEncountersApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalEncountersApi getClinicalEncountersApi() {
    return ClinicalEncountersApi(dio, serializers);
  }

  /// Get ClinicalMedicationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalMedicationApi getClinicalMedicationApi() {
    return ClinicalMedicationApi(dio, serializers);
  }

  /// Get ClinicalReferralsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalReferralsApi getClinicalReferralsApi() {
    return ClinicalReferralsApi(dio, serializers);
  }

  /// Get ClinicalScreeningApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ClinicalScreeningApi getClinicalScreeningApi() {
    return ClinicalScreeningApi(dio, serializers);
  }

  /// Get CohortExportsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CohortExportsApi getCohortExportsApi() {
    return CohortExportsApi(dio, serializers);
  }

  /// Get CohortProfilesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  CohortProfilesApi getCohortProfilesApi() {
    return CohortProfilesApi(dio, serializers);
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

  /// Get DiagnosticsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  DiagnosticsApi getDiagnosticsApi() {
    return DiagnosticsApi(dio, serializers);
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

  /// Get EnrolmentBatchesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  EnrolmentBatchesApi getEnrolmentBatchesApi() {
    return EnrolmentBatchesApi(dio, serializers);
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

  /// Get FilesLifecycleApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FilesLifecycleApi getFilesLifecycleApi() {
    return FilesLifecycleApi(dio, serializers);
  }

  /// Get FinanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceApi getFinanceApi() {
    return FinanceApi(dio, serializers);
  }

  /// Get FinanceAdjustmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceAdjustmentsApi getFinanceAdjustmentsApi() {
    return FinanceAdjustmentsApi(dio, serializers);
  }

  /// Get FinanceBillingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceBillingApi getFinanceBillingApi() {
    return FinanceBillingApi(dio, serializers);
  }

  /// Get FinanceProviderOperationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceProviderOperationsApi getFinanceProviderOperationsApi() {
    return FinanceProviderOperationsApi(dio, serializers);
  }

  /// Get FinanceRestrictedFundsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  FinanceRestrictedFundsApi getFinanceRestrictedFundsApi() {
    return FinanceRestrictedFundsApi(dio, serializers);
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

  /// Get GovernedRecordsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  GovernedRecordsApi getGovernedRecordsApi() {
    return GovernedRecordsApi(dio, serializers);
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

  /// Get HREmploymentApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  HREmploymentApi getHREmploymentApi() {
    return HREmploymentApi(dio, serializers);
  }

  /// Get HealthApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  HealthApi getHealthApi() {
    return HealthApi(dio, serializers);
  }

  /// Get ICTSupportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ICTSupportApi getICTSupportApi() {
    return ICTSupportApi(dio, serializers);
  }

  /// Get ITSupportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ITSupportApi getITSupportApi() {
    return ITSupportApi(dio, serializers);
  }

  /// Get ITSupportIntegrationChangesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ITSupportIntegrationChangesApi getITSupportIntegrationChangesApi() {
    return ITSupportIntegrationChangesApi(dio, serializers);
  }

  /// Get ITSupportServicesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ITSupportServicesApi getITSupportServicesApi() {
    return ITSupportServicesApi(dio, serializers);
  }

  /// Get IdentityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  IdentityApi getIdentityApi() {
    return IdentityApi(dio, serializers);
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

  /// Get InstitutionRulesProgrammesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  InstitutionRulesProgrammesApi getInstitutionRulesProgrammesApi() {
    return InstitutionRulesProgrammesApi(dio, serializers);
  }

  /// Get InstitutionRulesTVETAuthoritiesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  InstitutionRulesTVETAuthoritiesApi getInstitutionRulesTVETAuthoritiesApi() {
    return InstitutionRulesTVETAuthoritiesApi(dio, serializers);
  }

  /// Get IntegrationsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  IntegrationsApi getIntegrationsApi() {
    return IntegrationsApi(dio, serializers);
  }

  /// Get IntegrationsVideoApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  IntegrationsVideoApi getIntegrationsVideoApi() {
    return IntegrationsVideoApi(dio, serializers);
  }

  /// Get IssuedDocumentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  IssuedDocumentsApi getIssuedDocumentsApi() {
    return IssuedDocumentsApi(dio, serializers);
  }

  /// Get LMSApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSApi getLMSApi() {
    return LMSApi(dio, serializers);
  }

  /// Get LMSAccessApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSAccessApi getLMSAccessApi() {
    return LMSAccessApi(dio, serializers);
  }

  /// Get LMSDiscussionApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSDiscussionApi getLMSDiscussionApi() {
    return LMSDiscussionApi(dio, serializers);
  }

  /// Get LMSGovernanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSGovernanceApi getLMSGovernanceApi() {
    return LMSGovernanceApi(dio, serializers);
  }

  /// Get LMSGovernedRecordsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSGovernedRecordsApi getLMSGovernedRecordsApi() {
    return LMSGovernedRecordsApi(dio, serializers);
  }

  /// Get LMSOfflineApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSOfflineApi getLMSOfflineApi() {
    return LMSOfflineApi(dio, serializers);
  }

  /// Get LMSQuizJourneyApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSQuizJourneyApi getLMSQuizJourneyApi() {
    return LMSQuizJourneyApi(dio, serializers);
  }

  /// Get LMSQuizzesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSQuizzesApi getLMSQuizzesApi() {
    return LMSQuizzesApi(dio, serializers);
  }

  /// Get LMSUnlockingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSUnlockingApi getLMSUnlockingApi() {
    return LMSUnlockingApi(dio, serializers);
  }

  /// Get LMSVideoApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSVideoApi getLMSVideoApi() {
    return LMSVideoApi(dio, serializers);
  }

  /// Get LMSVideoRecordingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LMSVideoRecordingApi getLMSVideoRecordingApi() {
    return LMSVideoRecordingApi(dio, serializers);
  }

  /// Get LabApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LabApi getLabApi() {
    return LabApi(dio, serializers);
  }

  /// Get LearnerBatchesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LearnerBatchesApi getLearnerBatchesApi() {
    return LearnerBatchesApi(dio, serializers);
  }

  /// Get LearnerMembershipApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LearnerMembershipApi getLearnerMembershipApi() {
    return LearnerMembershipApi(dio, serializers);
  }

  /// Get LearnerRecordsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LearnerRecordsApi getLearnerRecordsApi() {
    return LearnerRecordsApi(dio, serializers);
  }

  /// Get LibraryApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LibraryApi getLibraryApi() {
    return LibraryApi(dio, serializers);
  }

  /// Get LocalePolicyApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  LocalePolicyApi getLocalePolicyApi() {
    return LocalePolicyApi(dio, serializers);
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

  /// Get OfflineBoundariesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OfflineBoundariesApi getOfflineBoundariesApi() {
    return OfflineBoundariesApi(dio, serializers);
  }

  /// Get OnboardingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OnboardingApi getOnboardingApi() {
    return OnboardingApi(dio, serializers);
  }

  /// Get OperationsEvidenceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OperationsEvidenceApi getOperationsEvidenceApi() {
    return OperationsEvidenceApi(dio, serializers);
  }

  /// Get OrganizationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationApi getOrganizationApi() {
    return OrganizationApi(dio, serializers);
  }

  /// Get OrganizationAuthorityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationAuthorityApi getOrganizationAuthorityApi() {
    return OrganizationAuthorityApi(dio, serializers);
  }

  /// Get OrganizationInstitutionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  OrganizationInstitutionsApi getOrganizationInstitutionsApi() {
    return OrganizationInstitutionsApi(dio, serializers);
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

  /// Get PayrollApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PayrollApi getPayrollApi() {
    return PayrollApi(dio, serializers);
  }

  /// Get PlanTemplatesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlanTemplatesApi getPlanTemplatesApi() {
    return PlanTemplatesApi(dio, serializers);
  }

  /// Get PlatformApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformApi getPlatformApi() {
    return PlatformApi(dio, serializers);
  }

  /// Get PlatformAdminApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformAdminApi getPlatformAdminApi() {
    return PlatformAdminApi(dio, serializers);
  }

  /// Get PlatformJobSchedulesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformJobSchedulesApi getPlatformJobSchedulesApi() {
    return PlatformJobSchedulesApi(dio, serializers);
  }

  /// Get PlatformPricingApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformPricingApi getPlatformPricingApi() {
    return PlatformPricingApi(dio, serializers);
  }

  /// Get PlatformPrivacyIncidentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformPrivacyIncidentsApi getPlatformPrivacyIncidentsApi() {
    return PlatformPrivacyIncidentsApi(dio, serializers);
  }

  /// Get PlatformReleaseApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformReleaseApi getPlatformReleaseApi() {
    return PlatformReleaseApi(dio, serializers);
  }

  /// Get PlatformReleaseActivationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformReleaseActivationApi getPlatformReleaseActivationApi() {
    return PlatformReleaseActivationApi(dio, serializers);
  }

  /// Get PlatformSubscriptionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PlatformSubscriptionsApi getPlatformSubscriptionsApi() {
    return PlatformSubscriptionsApi(dio, serializers);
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

  /// Get PrivacyApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  PrivacyApi getPrivacyApi() {
    return PrivacyApi(dio, serializers);
  }

  /// Get ProviderCallbacksApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ProviderCallbacksApi getProviderCallbacksApi() {
    return ProviderCallbacksApi(dio, serializers);
  }

  /// Get ProviderDataExchangeApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ProviderDataExchangeApi getProviderDataExchangeApi() {
    return ProviderDataExchangeApi(dio, serializers);
  }

  /// Get ProviderOperationDecisionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ProviderOperationDecisionsApi getProviderOperationDecisionsApi() {
    return ProviderOperationDecisionsApi(dio, serializers);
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

  /// Get RecognitionApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RecognitionApi getRecognitionApi() {
    return RecognitionApi(dio, serializers);
  }

  /// Get RecordBoundariesMessagesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RecordBoundariesMessagesApi getRecordBoundariesMessagesApi() {
    return RecordBoundariesMessagesApi(dio, serializers);
  }

  /// Get RecruitmentApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  RecruitmentApi getRecruitmentApi() {
    return RecruitmentApi(dio, serializers);
  }

  /// Get ReleaseAuthorityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReleaseAuthorityApi getReleaseAuthorityApi() {
    return ReleaseAuthorityApi(dio, serializers);
  }

  /// Get ReleaseControlApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReleaseControlApi getReleaseControlApi() {
    return ReleaseControlApi(dio, serializers);
  }

  /// Get ReportCardDeliveriesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportCardDeliveriesApi getReportCardDeliveriesApi() {
    return ReportCardDeliveriesApi(dio, serializers);
  }

  /// Get ReportCardIssuesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  ReportCardIssuesApi getReportCardIssuesApi() {
    return ReportCardIssuesApi(dio, serializers);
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

  /// Get SecurityKeysAndSupplyChainApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SecurityKeysAndSupplyChainApi getSecurityKeysAndSupplyChainApi() {
    return SecurityKeysAndSupplyChainApi(dio, serializers);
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

  /// Get SettingsCountryProfilesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SettingsCountryProfilesApi getSettingsCountryProfilesApi() {
    return SettingsCountryProfilesApi(dio, serializers);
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

  /// Get StaffWorkAndLeaveApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  StaffWorkAndLeaveApi getStaffWorkAndLeaveApi() {
    return StaffWorkAndLeaveApi(dio, serializers);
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

  /// Get SubjectCatalogueApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubjectCatalogueApi getSubjectCatalogueApi() {
    return SubjectCatalogueApi(dio, serializers);
  }

  /// Get SubjectOptionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubjectOptionsApi getSubjectOptionsApi() {
    return SubjectOptionsApi(dio, serializers);
  }

  /// Get SubjectsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubjectsApi getSubjectsApi() {
    return SubjectsApi(dio, serializers);
  }

  /// Get SubscriptionApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubscriptionApi getSubscriptionApi() {
    return SubscriptionApi(dio, serializers);
  }

  /// Get SubscriptionPoliciesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SubscriptionPoliciesApi getSubscriptionPoliciesApi() {
    return SubscriptionPoliciesApi(dio, serializers);
  }

  /// Get SupportApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  SupportApi getSupportApi() {
    return SupportApi(dio, serializers);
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

  /// Get TenancyLifecycleApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TenancyLifecycleApi getTenancyLifecycleApi() {
    return TenancyLifecycleApi(dio, serializers);
  }

  /// Get TertiaryApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryApi getTertiaryApi() {
    return TertiaryApi(dio, serializers);
  }

  /// Get TertiaryAcademicPeriodsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryAcademicPeriodsApi getTertiaryAcademicPeriodsApi() {
    return TertiaryAcademicPeriodsApi(dio, serializers);
  }

  /// Get TertiaryAttendanceApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryAttendanceApi getTertiaryAttendanceApi() {
    return TertiaryAttendanceApi(dio, serializers);
  }

  /// Get TertiaryAttendanceDecisionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryAttendanceDecisionsApi getTertiaryAttendanceDecisionsApi() {
    return TertiaryAttendanceDecisionsApi(dio, serializers);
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

  /// Get TertiaryRegistrationRulesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TertiaryRegistrationRulesApi getTertiaryRegistrationRulesApi() {
    return TertiaryRegistrationRulesApi(dio, serializers);
  }

  /// Get TimetableVersionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TimetableVersionsApi getTimetableVersionsApi() {
    return TimetableVersionsApi(dio, serializers);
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

  /// Get TransportHandoverAuthoritiesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  TransportHandoverAuthoritiesApi getTransportHandoverAuthoritiesApi() {
    return TransportHandoverAuthoritiesApi(dio, serializers);
  }

  /// Get UniversityApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityApi getUniversityApi() {
    return UniversityApi(dio, serializers);
  }

  /// Get UniversityAppointmentsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityAppointmentsApi getUniversityAppointmentsApi() {
    return UniversityAppointmentsApi(dio, serializers);
  }

  /// Get UniversityCourseCatalogueApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityCourseCatalogueApi getUniversityCourseCatalogueApi() {
    return UniversityCourseCatalogueApi(dio, serializers);
  }

  /// Get UniversityProfessionalRegistrationPreparationApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityProfessionalRegistrationPreparationApi
      getUniversityProfessionalRegistrationPreparationApi() {
    return UniversityProfessionalRegistrationPreparationApi(dio, serializers);
  }

  /// Get UniversityResearchPanelAndCapabilityDecisionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityResearchPanelAndCapabilityDecisionsApi
      getUniversityResearchPanelAndCapabilityDecisionsApi() {
    return UniversityResearchPanelAndCapabilityDecisionsApi(dio, serializers);
  }

  /// Get UniversityResearchPolicyLifecyclesApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityResearchPolicyLifecyclesApi
      getUniversityResearchPolicyLifecyclesApi() {
    return UniversityResearchPolicyLifecyclesApi(dio, serializers);
  }

  /// Get UniversityStructureVersionsApi instance, base route and serializer can be overridden by a given but be careful,
  /// by doing that all interceptors will not be executed
  UniversityStructureVersionsApi getUniversityStructureVersionsApi() {
    return UniversityStructureVersionsApi(dio, serializers);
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
