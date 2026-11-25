import 'dart:convert';

import 'package:brightpath/core/monitoring/crash_canary_denial.dart';
import 'package:brightpath/core/monitoring/crash_consent_queue.dart';
import 'package:brightpath/core/monitoring/crash_inventory_gate.dart';
import 'package:brightpath/core/monitoring/sentry_bootstrap.dart';
import 'package:brightpath/core/monitoring/sentry_privacy.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// FR-010 / FR-011 / US-83.4 (BP-CRASH-EVENT-001): the native crash path is
/// admitted only by its own CRASH inventory and kill-switch key, and every
/// seeded canary is denied or absent at beforeSend.
const _dsn = 'https://k@o.ingest/1';
const _canary = 'CANARY7f3e';
const _uuid = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

TelemetryInventoryEntry _row(
  TelemetryInventoryKind kind, {
  TelemetryInventoryStatus status = TelemetryInventoryStatus.approved,
  String? receipt = 'OWNER-TELEMETRY-001#r1',
  int version = 1,
  String provider = crashProvider,
}) =>
    TelemetryInventoryEntry(
      kind: kind,
      version: version,
      status: status,
      approvalReceiptRef: receipt,
      provider: provider,
      killSwitchKey: crashKillSwitchKey,
    );

/// Adds `extra` through the wire form (the typed field is deprecated).
SentryEvent _canaryEvent({
  Map<String, dynamic>? extra,
  Map<String, String>? tags,
  List<SentryStackFrame>? frames,
}) {
  final base = _baseEvent(tags: tags, frames: frames);
  // 10.x replaced `copyWith` with mutable protocol classes.
  final event = SentryEvent.fromJson({
    ...base.toJson(),
    'extra': extra ?? {'note': 'lesson content $_canary'},
  });
  return event..contexts = base.contexts;
}

SentryEvent _baseEvent({
  Map<String, String>? tags,
  List<SentryStackFrame>? frames,
}) =>
    SentryEvent(
      eventId: SentryId.newId(),
      message: SentryMessage('password=$_canary token=$_canary'),
      exceptions: [
        SentryException(
          type: 'StateError',
          value: 'child Jane Doe $_canary',
          stackTrace: SentryStackTrace(
            frames: frames ??
                [
                  SentryStackFrame(
                    fileName: 'package:brightpath/x.dart',
                    function: 'build',
                    lineNo: 10,
                    vars: {'secret': _canary},
                  ),
                ],
          ),
        ),
      ],
      transaction: '/students/$_uuid/attendance',
      tags: tags ?? {'screen': 'attendance', 'child_name': _canary},
      user: SentryUser(id: _uuid, email: '$_canary@x.org', name: _canary),
      request: SentryRequest(
        url: 'https://api/x?$_canary',
        cookies: 'sid=$_canary',
        headers: {'Authorization': 'Bearer $_canary'},
        data: {'body': _canary},
      ),
      breadcrumbs: [
        Breadcrumb(message: _canary, data: {'k': _canary}),
      ],
      contexts: Contexts(
        device: SentryDevice(model: _canary, name: _canary),
        operatingSystem: SentryOperatingSystem(rooted: true),
      ),
    );

/// The privacy filter the real options install, with the crash gate on top.
SentryEvent? _send(SentryEvent e, {CrashConsentQueue? queue}) {
  final hint = Hint()
    ..screenshot = SentryAttachment.fromIntList([1, 2], 'shot.png');
  final out = crashCanaryBeforeSend(
    e,
    hint,
    inner: (ev, h) => filterSentryEvent(ev, dropAll: false, hint: h),
    queue: queue ?? CrashConsentQueue(close: () async {}, log: (_) {}),
  );
  expect(hint.screenshot, isNull, reason: 'screenshot canary left the hint');
  return out as SentryEvent?;
}

void main() {
  group('admission (FR-011: approvals are not transferable)', () {
    test('a DSN without the CRASH inventory leaves crash and replay off', () {
      final a = resolveCrashAdmission(dsn: _dsn, inventories: const []);
      expect(a.admitted, isFalse);
      expect(a.code, CrashAdmissionCode.inventoryMissing);
      expect(a.replayAdmitted, isFalse);
      expect(
        resolveSentryInitState(dsn: _dsn, isReleaseBuild: true, crash: a),
        SentryInitState.disabledCrashInventory,
      );
    });

    test('the default artifact (no defines) is not admitted', () {
      expect(crashInventoriesFromDefines(), isEmpty);
      expect(resolveCrashAdmission(dsn: _dsn).admitted, isFalse);
      expect(crashInventoriesFromDefines(version: '1', receipt: ''), isEmpty);
      expect(crashInventoriesFromDefines(version: 'x', receipt: 'r'), isEmpty);
    });

    test('an approved OPERATIONAL inventory alone leaves crash off', () {
      final a = resolveCrashAdmission(
        dsn: _dsn,
        inventories: [_row(TelemetryInventoryKind.operational)],
      );
      expect(a.code, CrashAdmissionCode.inventoryMissing);
    });

    test(
      'a draft, receipt-less or other-provider CRASH row is not approval',
      () {
        for (final row in [
          _row(
            TelemetryInventoryKind.crash,
            status: TelemetryInventoryStatus.draft,
          ),
          _row(TelemetryInventoryKind.crash, receipt: null),
          _row(TelemetryInventoryKind.crash, provider: 'other'),
          _row(
            TelemetryInventoryKind.crash,
            status: TelemetryInventoryStatus.revoked,
          ),
        ]) {
          expect(
            resolveCrashAdmission(dsn: _dsn, inventories: [row]).admitted,
            isFalse,
          );
        }
      },
    );

    test('kill switch removed (no provider key) turns crash off', () {
      final a = telemetryCrashAdmitted(
        [
          _row(TelemetryInventoryKind.crash),
        ],
        presentCrashKeys(dsn: ''),
      );
      expect(a.code, CrashAdmissionCode.inventoryKilled);
    });

    test('approved CRASH inventory plus key is admitted; replay never is', () {
      final rows = [_row(TelemetryInventoryKind.crash)];
      final a = resolveCrashAdmission(dsn: _dsn, inventories: rows);
      expect(a.admitted, isTrue);
      expect(a.replayAdmitted, isFalse);
      expect(replayAdmitted([_row(TelemetryInventoryKind.replay)]), isFalse);
      expect(
        resolveSentryInitState(dsn: _dsn, isReleaseBuild: true, crash: a),
        SentryInitState.enabled,
      );
    });

    test(
      'a missing inventory logs a clear line and runs the app only',
      () async {
        final logs = <String>[];
        var ran = 0;
        var initCalled = false;
        final state = await startSentry(
          dsn: _dsn,
          environment: 'production',
          appRunner: () => ran++,
          initializer: (_, {appRunner}) async => initCalled = true,
          isReleaseBuild: true,
          log: logs.add,
          crash: CrashInventoryAdmission.missing,
        );
        expect(state, SentryInitState.disabledCrashInventory);
        expect(initCalled, isFalse);
        expect(ran, 1);
        expect(logs.single, contains('CRASH.INVENTORY.MISSING'));
      },
    );
  });

  group('canaries never leave beforeSend (FR-010, US-83.4)', () {
    test('credential, content, child-data and screenshot canaries absent', () {
      final out = _send(_canaryEvent());
      expect(out, isNotNull);
      final json = jsonEncode(out!.toJson());
      expect(json, isNot(contains(_canary)));
      expect(out.breadcrumbs ?? const [], isEmpty);
      expect(out.request, isNull);
      expect(out.toJson().containsKey('extra'), isFalse);
      expect(out.message, isNull);
      expect(out.contexts.device, isNull);
      expect(out.contexts.operatingSystem, isNull);
      expect(out.user?.id, _uuid);
      expect(out.user?.email, isNull);
      expect(out.exceptions!.single.type, 'StateError');
      expect(out.exceptions!.single.value, isEmpty);
      expect(out.transaction, '/students/:id/attendance');
      expect(out.tags, {'screen': 'attendance'});
    });

    final denied = <String, SentryEvent>{
      'grade': _canaryEvent(extra: {'final_grade': 'A'}),
      'health': _canaryEvent(extra: {'allergy_list': 'x'}),
      'device fingerprint': _canaryEvent(tags: {'device_id': 'abc'}),
      'root/jailbreak': _canaryEvent(extra: {'is_rooted': true}),
      'source map (frame)': _canaryEvent(
        frames: [SentryStackFrame(fileName: 'main.dart.js.map', lineNo: 1)],
      ),
    };
    for (final c in denied.entries) {
      test('${c.key} canary drops the whole event', () {
        expect(_send(c.value), isNull);
      });
    }

    test('a source-map debug image drops the event', () {
      final e = _canaryEvent()
        ..debugMeta = DebugMeta(images: [DebugImage(type: 'sourcemap')]);
      expect(crashEventDenied(e), isTrue);
      expect(_send(e), isNull);
    });

    test('a grade field in a custom context drops the event', () {
      final e = _canaryEvent(extra: {})
        ..contexts['extras'] = {'test_score': 91};
      expect(_send(e), isNull);
    });

    test('options install the crash gate and disable the offline cache', () {
      final o = SentryFlutterOptions()..maxCacheItems = 30;
      configureSentryOptions(
        o,
        dsn: _dsn,
        environment: 'production',
        dropAll: false,
      );
      expect(o.maxCacheItems, 0);
      final out = o.beforeSend!(_canaryEvent(extra: {'gpa': 3.1}), Hint());
      expect(out, isNull);
    });
  });
}
