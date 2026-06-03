import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for UsersApi
void main() {
  final instance = BrightpathApi().getUsersApi();

  group(UsersApi, () {
    // Create a new user profile
    //
    //Future usersControllerCreate() async
    test('test usersControllerCreate', () async {
      // TODO
    });

    // List all users
    //
    //Future usersControllerFindAll() async
    test('test usersControllerFindAll', () async {
      // TODO
    });

    // Get a user by ID
    //
    //Future usersControllerFindOne(String id) async
    test('test usersControllerFindOne', () async {
      // TODO
    });

    // Get accessibility preferences
    //
    //Future usersControllerGetAccessibilityPreferences() async
    test('test usersControllerGetAccessibilityPreferences', () async {
      // TODO
    });

    // Get locale preference for a user
    //
    //Future usersControllerGetLocalePreference(String id) async
    test('test usersControllerGetLocalePreference', () async {
      // TODO
    });

    // Get current user profile
    //
    //Future usersControllerGetMyProfile() async
    test('test usersControllerGetMyProfile', () async {
      // TODO
    });

    // Check if user must change their password
    //
    //Future usersControllerGetPasswordStatus() async
    test('test usersControllerGetPasswordStatus', () async {
      // TODO
    });

    // List all user profiles with roles for the tenant
    //
    //Future usersControllerGetProfilesWithRoles() async
    test('test usersControllerGetProfilesWithRoles', () async {
      // TODO
    });

    // Mark onboarding as complete for the current user
    //
    //Future usersControllerMarkOnboardingComplete() async
    test('test usersControllerMarkOnboardingComplete', () async {
      // TODO
    });

    // Acknowledge password change
    //
    //Future usersControllerMarkPasswordChanged() async
    test('test usersControllerMarkPasswordChanged', () async {
      // TODO
    });

    // Delete a user by ID
    //
    //Future usersControllerRemove(String id) async
    test('test usersControllerRemove', () async {
      // TODO
    });

    // Update a user by ID
    //
    //Future usersControllerUpdate(String id) async
    test('test usersControllerUpdate', () async {
      // TODO
    });

    // Update accessibility preferences
    //
    //Future usersControllerUpdateAccessibilityPreferences() async
    test('test usersControllerUpdateAccessibilityPreferences', () async {
      // TODO
    });

    // Update current user consent preferences
    //
    //Future usersControllerUpdateMyConsents() async
    test('test usersControllerUpdateMyConsents', () async {
      // TODO
    });

    // Update current user profile
    //
    //Future usersControllerUpdateMyProfile(UpdateProfileDto updateProfileDto) async
    test('test usersControllerUpdateMyProfile', () async {
      // TODO
    });

  });
}
