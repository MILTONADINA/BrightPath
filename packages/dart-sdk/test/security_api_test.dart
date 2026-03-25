import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for SecurityApi
void main() {
  final instance = BrightpathApi().getSecurityApi();

  group(SecurityApi, () {
    // Disable MFA for a user
    //
    //Future securityControllerDisableMfa(String userId) async
    test('test securityControllerDisableMfa', () async {
      // TODO
    });

    // Enable MFA for a user
    //
    //Future securityControllerEnableMfa(String userId) async
    test('test securityControllerEnableMfa', () async {
      // TODO
    });

    // Get recent audit logs
    //
    //Future securityControllerGetAuditLogs(num limit) async
    test('test securityControllerGetAuditLogs', () async {
      // TODO
    });

    // Get MFA status for a user
    //
    //Future securityControllerGetMfaStatus(String userId) async
    test('test securityControllerGetMfaStatus', () async {
      // TODO
    });

    // Get security events for a user
    //
    //Future securityControllerGetSecurityEvents(String userId, num limit) async
    test('test securityControllerGetSecurityEvents', () async {
      // TODO
    });

    // Get trusted devices for a user
    //
    //Future securityControllerGetTrustedDevices(String userId) async
    test('test securityControllerGetTrustedDevices', () async {
      // TODO
    });

    // Get active sessions for a user
    //
    //Future securityControllerGetUserSessions(String userId) async
    test('test securityControllerGetUserSessions', () async {
      // TODO
    });

    // Log a security event
    //
    //Future securityControllerLogEvent() async
    test('test securityControllerLogEvent', () async {
      // TODO
    });

    // Terminate all other sessions for a user
    //
    //Future securityControllerTerminateOthers(String userId) async
    test('test securityControllerTerminateOthers', () async {
      // TODO
    });

    // Terminate a specific session
    //
    //Future securityControllerTerminateSession(String sessionId) async
    test('test securityControllerTerminateSession', () async {
      // TODO
    });

  });
}
