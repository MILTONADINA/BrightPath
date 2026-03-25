import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for DepartmentsApi
void main() {
  final instance = BrightpathApi().getDepartmentsApi();

  group(DepartmentsApi, () {
    // List all departments
    //
    //Future departmentsControllerFindAll(String schoolId) async
    test('test departmentsControllerFindAll', () async {
      // TODO
    });

    // Get department statistics
    //
    //Future departmentsControllerGetStats(String id) async
    test('test departmentsControllerGetStats', () async {
      // TODO
    });

  });
}
