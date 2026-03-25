import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ConsentsApi
void main() {
  final instance = BrightpathApi().getConsentsApi();

  group(ConsentsApi, () {
    // Batch check consents for multiple users
    //
    //Future consentsControllerBatchCheckConsents() async
    test('test consentsControllerBatchCheckConsents', () async {
      // TODO
    });

    // Check if user has opted in to a consent type
    //
    //Future consentsControllerCheckConsent(String type) async
    test('test consentsControllerCheckConsent', () async {
      // TODO
    });

    // Grant consent
    //
    //Future consentsControllerGrantConsent() async
    test('test consentsControllerGrantConsent', () async {
      // TODO
    });

    // Revoke consent
    //
    //Future consentsControllerRevokeConsent() async
    test('test consentsControllerRevokeConsent', () async {
      // TODO
    });

  });
}
