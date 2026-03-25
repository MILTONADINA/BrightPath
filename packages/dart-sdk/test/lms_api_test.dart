import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for LMSApi
void main() {
  final instance = BrightpathApi().getLMSApi();

  group(LMSApi, () {
    // Get course materials with details
    //
    //Future lmsControllerGetMaterialsDetailed() async
    test('test lmsControllerGetMaterialsDetailed', () async {
      // TODO
    });

  });
}
