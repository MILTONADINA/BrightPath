import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for AssignmentsApi
void main() {
  final instance = BrightpathApi().getAssignmentsApi();

  group(AssignmentsApi, () {
    // Close an assignment
    //
    //Future assignmentsControllerClose(String id) async
    test('test assignmentsControllerClose', () async {
      // TODO
    });

    // Create a new assignment
    //
    //Future assignmentsControllerCreate(CreateAssignmentDto createAssignmentDto) async
    test('test assignmentsControllerCreate', () async {
      // TODO
    });

    // List all assignments with optional filters
    //
    //Future assignmentsControllerFindAll(String courseId, String classId, String termId, String status) async
    test('test assignmentsControllerFindAll', () async {
      // TODO
    });

    // Get a single assignment by ID
    //
    //Future assignmentsControllerFindOne(String id) async
    test('test assignmentsControllerFindOne', () async {
      // TODO
    });

    // Publish an assignment
    //
    //Future assignmentsControllerPublish(String id) async
    test('test assignmentsControllerPublish', () async {
      // TODO
    });

    // Delete an assignment
    //
    //Future assignmentsControllerRemove(String id) async
    test('test assignmentsControllerRemove', () async {
      // TODO
    });

    // Update an assignment
    //
    //Future assignmentsControllerUpdate(String id, UpdateAssignmentDto updateAssignmentDto) async
    test('test assignmentsControllerUpdate', () async {
      // TODO
    });

  });
}
