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
      'F9 wiring NOT_PROVEN (bootstrap owned by core slice): app_bootstrap '
      'does not yet run the install-marker purge before Supabase.initialize',
      () {
    final src = File('lib/app_bootstrap.dart').readAsStringSync();
    expect(src, contains('Supabase.initialize('));
    expect(src, isNot(contains('admitAuthAfterReinstallPurge')));
    expect(src, isNot(contains('purgeSecureStorageOnReinstall')));
  });
}
