import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for LogsApi
void main() {
  final instance = BrightpathApi().getLogsApi();

  group(LogsApi, () {
    // Log debug info from the frontend
    //
    //Future logsControllerLogDebug() async
    test('test logsControllerLogDebug', () async {
      // TODO
    });

    // Log an error from the frontend
    //
    //Future logsControllerLogError() async
    test('test logsControllerLogError', () async {
      // TODO
    });

  });
}
