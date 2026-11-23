// ADR-012 falsifier F9 (reinstall purge), ADR-012 section 3 /
// OWNER-NATIVE-001 item 3 (the install-marker clause is not minted yet).
// Fakes only the platform secure-storage channel (the plugin's test
// platform); the marker is a real file in a temp directory.
import 'dart:io';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, String> _leftovers() => {
      'sb-ref-auth-token': '{"refresh_token":"old"}',
      'auth_identity_user-1': '{}',
      'sync_session_user_id': 'user-1',
      'native_revocation_capability.s1': 'cap',
      'drift_db_key': 'k',
    };

/// Records which Keychain accessibility each deleteAll targets: the plugin's
/// mock platform ignores options, so it cannot tell the two purges apart.
class _RecordingStorage extends FlutterSecureStorage {
  _RecordingStorage();
  final deletedWith = <AppleOptions?>[];
  bool retainLegacy = false;

  @override
  Future<void> deleteAll({
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      deletedWith.add(iOptions);

  @override
  Future<Map<String, String>> readAll({
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      retainLegacy && iOptions == legacyWhenUnlockedIOSOptions
          ? _leftovers()
          : const {};
}

void main() {
  late Directory dir;
  late SandboxInstallMarker marker;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('f9-');
    marker = SandboxInstallMarker(() async => dir);
  });
  tearDown(() => dir.delete(recursive: true));

  test(
      'F9 ADR-012-S3 OWNER-NATIVE-001-3 missing install marker deletes every '
      'leftover entry before Auth is admitted, then writes the marker',
      () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    Map<String, String>? seenAtAdmission;
    await admitAuthAfterReinstallPurge(
      storage: appSecureStorage,
      marker: marker,
      admitAuth: () async => seenAtAdmission = Map.of(keychain),
    );
    expect(seenAtAdmission, isEmpty);
    expect(await marker.exists(), isTrue);
  });

  test('F9 ADR-012-S3 present marker leaves entries untouched', () async {
    final keychain = _leftovers();
    FlutterSecureStorage.setMockInitialValues(keychain);
    await marker.write();
    expect(
      await purgeSecureStorageOnReinstall(
        storage: appSecureStorage,
        marker: marker,
      ),
      isFalse,
    );
    expect(keychain, _leftovers());
  });

  test(
      'F9 ADR-012-S3 a failing purge (locked keychain) writes no marker and '
      'never admits Auth', () async {
    // The plugin's test platform clears its map; an unmodifiable map makes
    // the platform delete fail the way a locked keychain does.
    FlutterSecureStorage.setMockInitialValues(Map.unmodifiable(_leftovers()));
    var admitted = false;
    await expectLater(
      admitAuthAfterReinstallPurge(
        storage: appSecureStorage,
        marker: marker,
        admitAuth: () async => admitted = true,
      ),
      throwsA(isA<UnsupportedError>()),
    );
    expect(admitted, isFalse);
    expect(await marker.exists(), isFalse);
  });

  test(
      'F9 ADR-012-S3 the purge targets both the current and the legacy '
      'Keychain accessibility', () async {
    final storage = _RecordingStorage();
    await purgeSecureStorageOnReinstall(storage: storage, marker: marker);
    expect(storage.deletedWith, [null, legacyWhenUnlockedIOSOptions]);
    expect(await marker.exists(), isTrue);
  });

  test(
      'F9 ADR-012-S3 bootstrap purges before migration and Supabase.initialize',
      () {
    final src = File('lib/app_bootstrap.dart').readAsStringSync();
    expect(src, contains('Supabase.initialize('));
    expect(src, contains('SandboxInstallMarker(getApplicationSupportDirectory)'));
    expect(src, contains('await purgeSecureStorageOnReinstall('));
    final purge = src.indexOf('await purgeSecureStorageOnReinstall(');
    expect(purge, lessThan(src.indexOf('await sessionStorage.initialize()')));
    expect(purge, lessThan(src.indexOf('await Supabase.initialize(')));
  });

  test('F9 ADR-012-S3 legacy-policy leftovers block Auth and marker write',
      () async {
    final storage = _RecordingStorage()..retainLegacy = true;
    var admitted = false;
    await expectLater(
      admitAuthAfterReinstallPurge(
        storage: storage,
        marker: marker,
        admitAuth: () async => admitted = true,
      ),
      throwsA(isA<ReinstallPurgeIncomplete>()),
    );
    expect(admitted, isFalse);
    expect(await marker.exists(), isFalse);
  });
}
