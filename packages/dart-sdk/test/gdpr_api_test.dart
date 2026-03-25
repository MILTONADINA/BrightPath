import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for GDPRApi
void main() {
  final instance = BrightpathApi().getGDPRApi();

  group(GDPRApi, () {
    // Create or update a consent record
    //
    //Future gdprControllerCreateConsent() async
    test('test gdprControllerCreateConsent', () async {
      // TODO
    });

    // Get consents for a user
    //
    //Future gdprControllerFindConsentsByUser(String userId) async
    test('test gdprControllerFindConsentsByUser', () async {
      // TODO
    });

    // Request data erasure for a user
    //
    //Future gdprControllerRequestDataErasure() async
    test('test gdprControllerRequestDataErasure', () async {
      // TODO
    });

    // Request a data export for a user
    //
    //Future gdprControllerRequestDataExport() async
    test('test gdprControllerRequestDataExport', () async {
      // TODO
    });

    // Update a consent record
    //
    //Future gdprControllerUpdateConsent(String consentId) async
    test('test gdprControllerUpdateConsent', () async {
      // TODO
    });

  });
}
