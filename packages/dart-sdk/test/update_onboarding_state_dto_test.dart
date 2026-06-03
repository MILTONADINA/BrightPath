import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';

// tests for UpdateOnboardingStateDto
void main() {
  final instance = UpdateOnboardingStateDtoBuilder();
  // TODO add properties to the builder and call build()

  group(UpdateOnboardingStateDto, () {
    // User persona (e.g. admin, teacher)
    // String persona
    test('to test the property `persona`', () async {
      // TODO
    });

    // Current onboarding step number
    // num currentStep
    test('to test the property `currentStep`', () async {
      // TODO
    });

    // List of completed step identifiers
    // BuiltList<String> completedSteps
    test('to test the property `completedSteps`', () async {
      // TODO
    });

    // List of skipped step identifiers
    // BuiltList<String> skippedSteps
    test('to test the property `skippedSteps`', () async {
      // TODO
    });

    // Arbitrary metadata for the onboarding state
    // JsonObject metadata
    test('to test the property `metadata`', () async {
      // TODO
    });

  });
}
