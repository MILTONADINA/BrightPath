import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for AuthApi
void main() {
  final instance = BrightpathApi().getAuthApi();

  group(AuthApi, () {
    // Check user permission
    //
    //Future authControllerCheckPermission() async
    test('test authControllerCheckPermission', () async {
      // TODO
    });

    // Check if a username exists
    //
    //Future authControllerCheckUsernameExists(String username) async
    test('test authControllerCheckUsernameExists', () async {
      // TODO
    });

    // [DEV] Self-assign a role
    //
    //Future authControllerDevAssignRole() async
    test('test authControllerDevAssignRole', () async {
      // TODO
    });

    // End impersonation session
    //
    //Future authControllerEndImpersonation(String sessionId) async
    test('test authControllerEndImpersonation', () async {
      // TODO
    });

    // Get current user roles
    //
    //Future authControllerGetCurrentUserRoles() async
    test('test authControllerGetCurrentUserRoles', () async {
      // TODO
    });

    // Get identity by user ID
    //
    //Future authControllerGetIdentityById(String userId) async
    test('test authControllerGetIdentityById', () async {
      // TODO
    });

    // Get identity by username
    //
    //Future authControllerGetIdentityByUsername(String username) async
    test('test authControllerGetIdentityByUsername', () async {
      // TODO
    });

    // Log an action during impersonation
    //
    //Future authControllerLogImpersonationAction(String sessionId) async
    test('test authControllerLogImpersonationAction', () async {
      // TODO
    });

    // Look up email by username (public)
    //
    //Future authControllerLookupEmailByUsername() async
    test('test authControllerLookupEmailByUsername', () async {
      // TODO
    });

    // Set username for a user
    //
    //Future authControllerSetUsername() async
    test('test authControllerSetUsername', () async {
      // TODO
    });

    // Start impersonation session
    //
    //Future authControllerStartImpersonation() async
    test('test authControllerStartImpersonation', () async {
      // TODO
    });

    // Trigger re-authentication for a user
    //
    //Future authControllerTriggerReauth(String userId) async
    test('test authControllerTriggerReauth', () async {
      // TODO
    });

    // Update session settings for tenant
    //
    //Future authControllerUpdateSessionSettings() async
    test('test authControllerUpdateSessionSettings', () async {
      // TODO
    });

    // Validate a username format and availability
    //
    //Future authControllerValidateUsername() async
    test('test authControllerValidateUsername', () async {
      // TODO
    });

  });
}
