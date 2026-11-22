import 'dart:io';

import 'package:brightpath/core/storage/ios_backup_exclusion.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('brightpath/backup_exclusion');
  final calls = <MethodCall>[];

  setUp(() {
    calls.clear();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
      calls.add(call);
      return null;
    });
  });
  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
  });

  test('ADR-011 Backup exclusion: every iOS open invokes the native hook',
      () async {
    final file = File('/sandbox/Documents/brightpath.sqlite');
    for (var i = 0; i < 2; i++) {
      await excludeIosDatabaseBackup(file, isIos: true);
    }
    expect(calls, hasLength(2));
    expect(calls.map((call) => call.method), everyElement('excludeDatabase'));
    expect(calls.map((call) => call.arguments), everyElement(file.path));
  });

  test('ADR-011 Backup exclusion: platform failure blocks admission', () async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (_) async {
      throw PlatformException(code: 'backup_exclusion_failed');
    });
    await expectLater(
      excludeIosDatabaseBackup(File('/sandbox/brightpath.sqlite'), isIos: true),
      throwsA(isA<PlatformException>()),
    );
  });

  test('ADR-011 Backup exclusion: Android does not invoke the iOS channel',
      () async {
    await excludeIosDatabaseBackup(
      File('/sandbox/brightpath.sqlite'),
      isIos: false,
    );
    expect(calls, isEmpty);
  });
}
