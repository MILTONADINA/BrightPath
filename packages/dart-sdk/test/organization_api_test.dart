import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for OrganizationApi
void main() {
  final instance = BrightpathApi().getOrganizationApi();

  group(OrganizationApi, () {
    // Mark onboarding as complete
    //
    //Future organizationControllerCompleteOnboarding() async
    test('test organizationControllerCompleteOnboarding', () async {
      // TODO
    });

    // Get country presets for organization configuration
    //
    //Future organizationControllerGetCountryPresets() async
    test('test organizationControllerGetCountryPresets', () async {
      // TODO
    });

    // Get current organization details
    //
    //Future organizationControllerGetCurrentOrganization() async
    test('test organizationControllerGetCurrentOrganization', () async {
      // TODO
    });

    // Get supported locales
    //
    //Future organizationControllerGetLocales() async
    test('test organizationControllerGetLocales', () async {
      // TODO
    });

    // Get organization metrics
    //
    //Future organizationControllerGetOrgMetrics() async
    test('test organizationControllerGetOrgMetrics', () async {
      // TODO
    });

    // Get tenant onboarding status (platform admin)
    //
    //Future organizationControllerGetTenantOnboardingStatus() async
    test('test organizationControllerGetTenantOnboardingStatus', () async {
      // TODO
    });

    // Get current user onboarding state
    //
    //Future organizationControllerGetUserOnboardingState() async
    test('test organizationControllerGetUserOnboardingState', () async {
      // TODO
    });

    // Initialize a new organization
    //
    //Future organizationControllerInitializeOrganization(InitializeOrgDto initializeOrgDto) async
    test('test organizationControllerInitializeOrganization', () async {
      // TODO
    });

    // Track an onboarding analytics event
    //
    //Future organizationControllerTrackOnboardingEvent() async
    test('test organizationControllerTrackOnboardingEvent', () async {
      // TODO
    });

    // Update current user onboarding state
    //
    //Future organizationControllerUpdateOnboardingState(UpdateOnboardingStateDto updateOnboardingStateDto) async
    test('test organizationControllerUpdateOnboardingState', () async {
      // TODO
    });

  });
}
