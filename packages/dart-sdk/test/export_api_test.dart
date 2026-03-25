import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ExportApi
void main() {
  final instance = BrightpathApi().getExportApi();

  group(ExportApi, () {
    // Export grades in CSV, Excel, or PDF format
    //
    //Future exportControllerExportGrades(String format, String studentId, String termId) async
    test('test exportControllerExportGrades', () async {
      // TODO
    });

    // Export students in CSV, Excel, or PDF format
    //
    //Future exportControllerExportStudents(String format, String tenantId) async
    test('test exportControllerExportStudents', () async {
      // TODO
    });

    // Get staff data as JSON
    //
    //Future exportControllerGetStaffJson(String tenantId) async
    test('test exportControllerGetStaffJson', () async {
      // TODO
    });

    // Get students data as JSON
    //
    //Future exportControllerGetStudentsJson(String tenantId) async
    test('test exportControllerGetStudentsJson', () async {
      // TODO
    });

  });
}
