import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ReportCardsApi
void main() {
  final instance = BrightpathApi().getReportCardsApi();

  group(ReportCardsApi, () {
    // Generate bulk report cards for a class
    //
    //Future reportCardsControllerGenerateBulkReportCards(String classId, String termId, String tenantId) async
    test('test reportCardsControllerGenerateBulkReportCards', () async {
      // TODO
    });

    // Generate report card for a student
    //
    //Future reportCardsControllerGenerateReportCard(String studentId, String termId, String tenantId) async
    test('test reportCardsControllerGenerateReportCard', () async {
      // TODO
    });

  });
}
