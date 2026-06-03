import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for OnboardingApi
void main() {
  final instance = BrightpathApi().getOnboardingApi();

  group(OnboardingApi, () {
    // Accept an invitation
    //
    //Future onboardingControllerAcceptInvitation() async
    test('test onboardingControllerAcceptInvitation', () async {
      // TODO
    });

    // Create an invitation for a new user
    //
    //Future onboardingControllerCreateInvitation() async
    test('test onboardingControllerCreateInvitation', () async {
      // TODO
    });

    // Get incomplete onboarding state for the current user
    //
    //Future onboardingControllerGetIncompleteState() async
    test('test onboardingControllerGetIncompleteState', () async {
      // TODO
    });

    // Look up an invitation by token
    //
    //Future onboardingControllerGetInvitationByToken(String token) async
    test('test onboardingControllerGetInvitationByToken', () async {
      // TODO
    });

    // Get onboarding state for the current user
    //
    //Future onboardingControllerGetOnboardingState() async
    test('test onboardingControllerGetOnboardingState', () async {
      // TODO
    });

    // Get onboarding status for the current user
    //
    //Future onboardingControllerGetOnboardingStatus() async
    test('test onboardingControllerGetOnboardingStatus', () async {
      // TODO
    });

    // Check current user profile tenant assignment
    //
    //Future onboardingControllerGetProfileStatus() async
    test('test onboardingControllerGetProfileStatus', () async {
      // TODO
    });

    // Send OTP to an identifier
    //
    //Future onboardingControllerSendOtp() async
    test('test onboardingControllerSendOtp', () async {
      // TODO
    });

    // Verify an OTP code
    //
    //Future onboardingControllerVerifyOtp() async
    test('test onboardingControllerVerifyOtp', () async {
      // TODO
    });

  });
}
