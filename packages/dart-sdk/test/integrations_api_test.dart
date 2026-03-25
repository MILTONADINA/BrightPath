import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for IntegrationsApi
void main() {
  final instance = BrightpathApi().getIntegrationsApi();

  group(IntegrationsApi, () {
    // Save integration credentials
    //
    //Future integrationsControllerSaveCredentials() async
    test('test integrationsControllerSaveCredentials', () async {
      // TODO
    });

    // Test an integration connection
    //
    //Future integrationsControllerTestConnection(String type) async
    test('test integrationsControllerTestConnection', () async {
      // TODO
    });

  });
}
