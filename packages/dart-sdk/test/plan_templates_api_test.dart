import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for PlanTemplatesApi
void main() {
  final instance = BrightpathApi().getPlanTemplatesApi();

  group(PlanTemplatesApi, () {
    // Create a new plan template
    //
    //Future planTemplatesControllerCreate() async
    test('test planTemplatesControllerCreate', () async {
      // TODO
    });

    // Get active plan templates
    //
    //Future planTemplatesControllerFindAll(String status) async
    test('test planTemplatesControllerFindAll', () async {
      // TODO
    });

  });
}
