import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for SubjectsApi
void main() {
  final instance = BrightpathApi().getSubjectsApi();

  group(SubjectsApi, () {
    // Create a subject
    //
    //Future subjectsControllerCreate() async
    test('test subjectsControllerCreate', () async {
      // TODO
    });

    // Enroll a student in a course
    //
    //Future subjectsControllerEnrollStudent() async
    test('test subjectsControllerEnrollStudent', () async {
      // TODO
    });

    // List all subjects
    //
    //Future subjectsControllerFindAll() async
    test('test subjectsControllerFindAll', () async {
      // TODO
    });

    // Get a single subject by ID
    //
    //Future subjectsControllerFindOne(String id) async
    test('test subjectsControllerFindOne', () async {
      // TODO
    });

    // Get student course enrollments
    //
    //Future subjectsControllerGetStudentEnrollments(String studentId) async
    test('test subjectsControllerGetStudentEnrollments', () async {
      // TODO
    });

    // Delete a subject
    //
    //Future subjectsControllerRemove(String id) async
    test('test subjectsControllerRemove', () async {
      // TODO
    });

    // Update a subject
    //
    //Future subjectsControllerUpdate(String id) async
    test('test subjectsControllerUpdate', () async {
      // TODO
    });

    // Remove a student from a course
    //
    //Future subjectsControllerWithdrawStudent(String enrollmentId) async
    test('test subjectsControllerWithdrawStudent', () async {
      // TODO
    });

  });
}
