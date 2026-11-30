// INV-VERIFY-024-TOPOLOGY: Verifies iOS native build wiring (Xcode project and ios/ tree) that no Dart test can execute.
// ADR-012 D1 / OWNER-PROVIDER-001: no Firebase client config in the iOS build
// while PushProviderAdmission.current.admitted is false.
import 'dart:io';

import 'package:brightpath/core/notifications/push_provider_admission.dart';
import 'package:flutter_test/flutter_test.dart';

import 'ios_firebase_resource_check.dart';

const _pbxproj = 'Runner.xcodeproj/project.pbxproj';
const _entry =
    'B93F41022F00000000000004 /* GoogleService-Info.plist in Resources */,';

Directory _fixture({required bool plist, required bool reference}) {
  final dir = Directory.systemTemp.createTempSync('bp_ios_fixture_');
  addTearDown(() => dir.deleteSync(recursive: true));
  Directory('${dir.path}/Runner.xcodeproj').createSync();
  Directory('${dir.path}/Runner').createSync();
  File('${dir.path}/$_pbxproj').writeAsStringSync(
    reference ? '\t\t\t\t$_entry\n' : '/* no firebase resource */\n',
  );
  if (plist) {
    File('${dir.path}/Runner/$firebaseIosConfigName')
        .writeAsStringSync('<plist/>');
  }
  return dir;
}

void main() {
  group('iOS Firebase client config while push is not admitted', () {
    test('a plist under ios/ fails the check', () {
      final problems = firebaseIosResourceProblems(
        _fixture(plist: true, reference: false),
        pushAdmitted: false,
      );
      expect(problems, hasLength(1));
      expect(problems.single, contains('exists at'));
    });

    test('a Resources build-phase reference fails the check', () {
      final problems = firebaseIosResourceProblems(
        _fixture(plist: false, reference: true),
        pushAdmitted: false,
      );
      expect(problems, hasLength(1));
      expect(problems.single, contains('project.pbxproj references'));
    });

    test('an admitted profile owns the plist and its reference', () {
      expect(
        firebaseIosResourceProblems(
          _fixture(plist: true, reference: true),
          pushAdmitted: true,
        ),
        isEmpty,
      );
    });

    test('a missing project file is a problem, not a silent pass', () {
      final dir = Directory.systemTemp.createTempSync('bp_ios_empty_');
      addTearDown(() => dir.deleteSync(recursive: true));
      expect(
        firebaseIosResourceProblems(dir, pushAdmitted: false),
        isNotEmpty,
      );
    });

    test('the repository ios tree passes for the build admission', () {
      expect(PushProviderAdmission.current.admitted, isFalse);
      expect(
        firebaseIosResourceProblems(
          Directory('ios'),
          pushAdmitted: PushProviderAdmission.current.admitted,
        ),
        isEmpty,
      );
    });
  });
}
