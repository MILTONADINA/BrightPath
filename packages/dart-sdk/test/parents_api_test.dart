import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for ParentsApi
void main() {
  final instance = BrightpathApi().getParentsApi();

  group(ParentsApi, () {
    // Get active children for a parent
    //
    //Future parentsControllerGetActiveChildren(String parentId) async
    test('test parentsControllerGetActiveChildren', () async {
      // TODO
    });

    // Get children for a parent
    //
    //Future parentsControllerGetChildren(String parentId) async
    test('test parentsControllerGetChildren', () async {
      // TODO
    });

    // Get consent records for a parent
    //
    //Future parentsControllerGetConsentRecords(String parentId) async
    test('test parentsControllerGetConsentRecords', () async {
      // TODO
    });

    // Get parental consents
    //
    //Future parentsControllerGetConsents(String parentId) async
    test('test parentsControllerGetConsents', () async {
      // TODO
    });

    // Get linked students for a parent
    //
    //Future parentsControllerGetLinkedStudents(String parentId) async
    test('test parentsControllerGetLinkedStudents', () async {
      // TODO
    });

    // Grant consent for a child
    //
    //Future parentsControllerGrantConsent(String parentId) async
    test('test parentsControllerGrantConsent', () async {
      // TODO
    });

    // Respond to a consent request
    //
    //Future parentsControllerRespondToConsent(String consentId) async
    test('test parentsControllerRespondToConsent', () async {
      // TODO
    });

  });
}
