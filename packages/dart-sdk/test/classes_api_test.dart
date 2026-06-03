import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ClassesApi
void main() {
  final instance = BrightpathApi().getClassesApi();

  group(ClassesApi, () {
    // Create a new class
    //
    //Future classesControllerCreate(CreateClassDto createClassDto) async
    test('test classesControllerCreate', () async {
      // TODO
    });

    // Create a new grade level
    //
    //Future classesControllerCreateGradeLevel() async
    test('test classesControllerCreateGradeLevel', () async {
      // TODO
    });

    // List all classes with optional filters
    //
    //Future classesControllerFindAll(String academicYearId, String classTeacherId) async
    test('test classesControllerFindAll', () async {
      // TODO
    });

    // List all grade levels
    //
    //Future classesControllerFindAllGradeLevels() async
    test('test classesControllerFindAllGradeLevels', () async {
      // TODO
    });

    // Get a single class by ID
    //
    //Future classesControllerFindOne(String id) async
    test('test classesControllerFindOne', () async {
      // TODO
    });

    // Get student count for a class
    //
    //Future classesControllerGetStudentCount(String id) async
    test('test classesControllerGetStudentCount', () async {
      // TODO
    });

    // Get timetable for a class
    //
    //Future classesControllerGetTimetable(String id) async
    test('test classesControllerGetTimetable', () async {
      // TODO
    });

    // Delete a class
    //
    //Future classesControllerRemove(String id) async
    test('test classesControllerRemove', () async {
      // TODO
    });

    // Delete a grade level
    //
    //Future classesControllerRemoveGradeLevel(String id) async
    test('test classesControllerRemoveGradeLevel', () async {
      // TODO
    });

    // Update a class
    //
    //Future classesControllerUpdate(String id) async
    test('test classesControllerUpdate', () async {
      // TODO
    });

    // Update a grade level
    //
    //Future classesControllerUpdateGradeLevel(String id) async
    test('test classesControllerUpdateGradeLevel', () async {
      // TODO
    });

  });
}
