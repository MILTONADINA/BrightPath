// ADR-012 D1 / OWNER-PROVIDER-001: Firebase starts only when the release
// profile admits push, and every push code path is inert otherwise.
//
// No Firebase app exists under `flutter test`, so any push path that reached
// FirebaseMessaging would throw or log a failure. The not-admitted tests
// assert that neither happens and that the Firebase initialiser never runs.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/notifications/push_notification_service.dart';
import 'package:brightpath/core/notifications/push_provider_admission.dart';
import 'package:brightpath/core/notifications/push_unregister.dart';
import 'package:dio/dio.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _RecordingApiClient extends ApiClient {
  _RecordingApiClient() : super(storage: FakeSecureStorage());

  final List<String> calls = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    return Response<T>(requestOptions: RequestOptions(path: path));
  }

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    calls.add('DELETE $path');
    return Response<T>(requestOptions: RequestOptions(path: path));
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late int initializerCalls;
  late List<String> logs;
  late DebugPrintCallback originalDebugPrint;

  setUp(() {
    initializerCalls = 0;
    logs = [];
    originalDebugPrint = debugPrint;
    debugPrint = (String? message, {int? wrapWidth}) => logs.add('$message');
  });

  tearDown(() {
    debugPrint = originalDebugPrint;
    PushProviderGate.resetForTesting();
  });

  group('PushProviderAdmission (deny by default)', () {
    test('this build admits no push provider (OWNER-PROVIDER-001)', () {
      expect(approvedPushProviderProfiles, isEmpty);
      expect(PushProviderAdmission.current.admitted, isFalse);
      expect(PushProviderGate.admitted, isFalse);
    });

    test('an empty or unapproved profile value is not admitted', () {
      expect(
        PushProviderAdmission.evaluate(profileValue: '').admitted,
        isFalse,
      );
      expect(
        PushProviderAdmission.evaluate(profileValue: 'r1-first-school')
            .admitted,
        isFalse,
      );
    });

    test('only a value in the approved set admits push', () {
      expect(
        PushProviderAdmission.evaluate(
          profileValue: ' r2-push ',
          approvedProfiles: const {'r2-push'},
        ).admitted,
        isTrue,
      );
    });
  });

  group('push not admitted', () {
    setUp(() {
      PushProviderGate.overrideForTesting(
        admission: PushProviderAdmission.notAdmitted,
        initializer: () async => initializerCalls++,
      );
    });

    test('initialize never calls the Firebase initialiser', () async {
      await PushNotificationService.initialize();
      expect(initializerCalls, 0);
      expect(await PushProviderGate.initializeFirebase(), isFalse);
      expect(initializerCalls, 0);
      expect(logs, isEmpty);
    });

    test('registration and token refresh are inert', () async {
      final api = _RecordingApiClient();
      await PushNotificationService.registerToken(api);
      expect(api.calls, isEmpty);
      expect(logs, isEmpty);
    });

    test('notification tap wiring is inert', () async {
      PushNotificationService.configureNavigation((_) {});
      await pumpEventQueue();
      expect(logs, isEmpty);
    });

    test('logout unregister is inert', () async {
      final api = _RecordingApiClient();
      final container = ProviderContainer(
        overrides: [apiClientProvider.overrideWithValue(api)],
      );
      addTearDown(container.dispose);
      final unregister = FutureProvider<void>(unregisterPushToken);
      await container.read(unregister.future);
      expect(api.calls, isEmpty);
      expect(logs, isEmpty);
    });
  });

  group('push admitted', () {
    test('initialize calls the Firebase initialiser exactly once', () async {
      PushProviderGate.overrideForTesting(
        admission: PushProviderAdmission.admittedForTesting,
        initializer: () async {
          initializerCalls++;
          // No google-services config under test: the pre-gate failure path.
          throw FirebaseException(plugin: 'core', code: 'not-configured');
        },
      );
      await PushNotificationService.initialize();
      expect(initializerCalls, 1);
      expect(logs.single, contains('Firebase init failed'));
    });

    test('the gate reports that the initialiser ran', () async {
      PushProviderGate.overrideForTesting(
        admission: PushProviderAdmission.admittedForTesting,
        initializer: () async => initializerCalls++,
      );
      expect(await PushProviderGate.initializeFirebase(), isTrue);
      expect(initializerCalls, 1);
    });

    test('logout unregister reaches FirebaseMessaging (unchanged path)',
        () async {
      PushProviderGate.overrideForTesting(
        admission: PushProviderAdmission.admittedForTesting,
      );
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(_RecordingApiClient()),
        ],
      );
      addTearDown(container.dispose);
      final unregister = FutureProvider<void>(unregisterPushToken);
      await container.read(unregister.future);
      // No Firebase app under test, so the admitted path fails and logs.
      expect(logs.single, contains('Push token unregister failed'));
    });
  });
}
