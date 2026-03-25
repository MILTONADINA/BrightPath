import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for HODApi
void main() {
  final instance = BrightpathApi().getHODApi();

  group(HODApi, () {
    // Count department staff members
    //
    //Future hodControllerCountDepartmentStaff(String id) async
    test('test hodControllerCountDepartmentStaff', () async {
      // TODO
    });

    // Create a department announcement
    //
    //Future hodControllerCreateAnnouncement() async
    test('test hodControllerCreateAnnouncement', () async {
      // TODO
    });

    // Create a delegation
    //
    //Future hodControllerCreateDelegation(String id) async
    test('test hodControllerCreateDelegation', () async {
      // TODO
    });

    // List active delegations
    //
    //Future hodControllerFindActiveDelegations(String id) async
    test('test hodControllerFindActiveDelegations', () async {
      // TODO
    });

    // List department announcements
    //
    //Future hodControllerFindAnnouncements() async
    test('test hodControllerFindAnnouncements', () async {
      // TODO
    });

    // List all delegations
    //
    //Future hodControllerFindDelegations(String id) async
    test('test hodControllerFindDelegations', () async {
      // TODO
    });

    // Get department by ID
    //
    //Future hodControllerFindDepartment(String id) async
    test('test hodControllerFindDepartment', () async {
      // TODO
    });

    // List department staff members
    //
    //Future hodControllerFindDepartmentStaff(String id) async
    test('test hodControllerFindDepartmentStaff', () async {
      // TODO
    });

    // List department subjects
    //
    //Future hodControllerFindDepartmentSubjects(String id) async
    test('test hodControllerFindDepartmentSubjects', () async {
      // TODO
    });

    // Find current HOD department
    //
    //Future hodControllerFindMyDepartment() async
    test('test hodControllerFindMyDepartment', () async {
      // TODO
    });

    // Find pending grades for department
    //
    //Future hodControllerFindPendingGrades(String id) async
    test('test hodControllerFindPendingGrades', () async {
      // TODO
    });

    // Get department statistics
    //
    //Future hodControllerGetStats(String id) async
    test('test hodControllerGetStats', () async {
      // TODO
    });

    // Revoke a delegation
    //
    //Future hodControllerRevokeDelegation(String id) async
    test('test hodControllerRevokeDelegation', () async {
      // TODO
    });

    // Verify grades
    //
    //Future hodControllerVerifyGrades() async
    test('test hodControllerVerifyGrades', () async {
      // TODO
    });

  });
}
