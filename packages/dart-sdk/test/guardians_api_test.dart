import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for GuardiansApi
void main() {
  final instance = BrightpathApi().getGuardiansApi();

  group(GuardiansApi, () {
    // Create a new guardian
    //
    //Future guardiansControllerCreate(CreateGuardianDto createGuardianDto) async
    test('test guardiansControllerCreate', () async {
      // TODO
    });

    // List all guardians for an organization
    //
    //Future guardiansControllerFindAll(String organizationId) async
    test('test guardiansControllerFindAll', () async {
      // TODO
    });

    // Find a guardian by phone number
    //
    //Future guardiansControllerFindByPhone(String phone) async
    test('test guardiansControllerFindByPhone', () async {
      // TODO
    });

    // Get guardians for a specific student
    //
    //Future guardiansControllerFindByStudent(String studentId) async
    test('test guardiansControllerFindByStudent', () async {
      // TODO
    });

    // Get a guardian by ID
    //
    //Future guardiansControllerFindOne(String id) async
    test('test guardiansControllerFindOne', () async {
      // TODO
    });

    // Link a guardian to a student
    //
    //Future guardiansControllerLinkToStudent(LinkGuardianToStudentDto linkGuardianToStudentDto) async
    test('test guardiansControllerLinkToStudent', () async {
      // TODO
    });

    // Delete a guardian record
    //
    //Future guardiansControllerRemove(String id) async
    test('test guardiansControllerRemove', () async {
      // TODO
    });

    // Unlink a guardian from a student
    //
    //Future guardiansControllerUnlinkFromStudent(String studentId, String guardianId) async
    test('test guardiansControllerUnlinkFromStudent', () async {
      // TODO
    });

    // Update a guardian record
    //
    //Future guardiansControllerUpdate(String id, UpdateGuardianDto updateGuardianDto) async
    test('test guardiansControllerUpdate', () async {
      // TODO
    });

    // Update a guardian-student link
    //
    //Future guardiansControllerUpdateLink(String linkId) async
    test('test guardiansControllerUpdateLink', () async {
      // TODO
    });

  });
}
