import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for AuthRolesApi
void main() {
  final instance = BrightpathApi().getAuthRolesApi();

  group(AuthRolesApi, () {
    // Check if a user has a specific permission
    //
    //Future rolesControllerCheckPermission() async
    test('test rolesControllerCheckPermission', () async {
      // TODO
    });

    // Create a new role context
    //
    //Future rolesControllerCreateRoleContext() async
    test('test rolesControllerCreateRoleContext', () async {
      // TODO
    });

    // Delete a role context
    //
    //Future rolesControllerDeleteRoleContext(String id) async
    test('test rolesControllerDeleteRoleContext', () async {
      // TODO
    });

    // Get all role contexts for the tenant
    //
    //Future rolesControllerGetAllContexts() async
    test('test rolesControllerGetAllContexts', () async {
      // TODO
    });

    // Get effective roles for a user
    //
    //Future rolesControllerGetEffectiveRoles(String userId) async
    test('test rolesControllerGetEffectiveRoles', () async {
      // TODO
    });

    // Get user identity by user ID
    //
    //Future rolesControllerGetIdentity(String userId) async
    test('test rolesControllerGetIdentity', () async {
      // TODO
    });

    // Look up user identity by username
    //
    //Future rolesControllerGetIdentityByUsername(String username) async
    test('test rolesControllerGetIdentityByUsername', () async {
      // TODO
    });

    // Get all role contexts for a user
    //
    //Future rolesControllerGetUserRoleContexts(String userId) async
    test('test rolesControllerGetUserRoleContexts', () async {
      // TODO
    });

    // Update a role context
    //
    //Future rolesControllerUpdateRoleContext(String id) async
    test('test rolesControllerUpdateRoleContext', () async {
      // TODO
    });

  });
}
